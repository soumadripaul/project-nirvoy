const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })
const Groq = require('groq-sdk')
const { truthLensStore } = require('../lib/truthLensStore')
const { retrieveRelevantChunks } = require('./truthLensRagService')

function rankRules(query, rules = []) {
    const normalizedQuery = String(query || '').toLowerCase()
    const queryTokens = new Set((normalizedQuery.match(/[a-z0-9]+/g) || []).filter((token) => token.length > 2))

    return rules
        .map((rule) => {
            const text = [rule.title, rule.quote, ...(rule.assertions || []).map(([assertion]) => assertion)].join(' ')
            const tokens = new Set((String(text || '').toLowerCase().match(/[a-z0-9]+/g) || []).filter((token) => token.length > 2))
            const overlap = [...queryTokens].filter((token) => tokens.has(token)).length
            const score = overlap / Math.max(1, Math.sqrt(queryTokens.size * tokens.size))
            return { ...rule, score, text }
        })
        .sort((left, right) => right.score - left.score)
}

async function getDocuments(question) {
    const retrieved = await retrieveRelevantChunks(question, { limit: 5 })
    if (retrieved?.length) {
        return retrieved.map((doc) => ({
            ...doc,
            text: doc.text || doc.quote || '',
            documentTitle: doc.documentTitle || doc.title || 'Rulebook excerpt',
            sourceSection: doc.sourceSection || '',
            sourcePage: doc.sourcePage || 0,
            sourceRuleId: doc.sourceRuleId || '',
        }))
    }

    const fallbackRules = rankRules(question, truthLensStore.rules || []).slice(0, 4)
    return fallbackRules.map((rule) => ({
        text: rule.quote || rule.title || '',
        documentTitle: rule.title || 'Rulebook excerpt',
        sourceSection: rule.section || '',
        sourcePage: rule.page || 0,
        sourceRuleId: rule.id || '',
        score: rule.score || 0,
    }))
}

async function answerQuestion(question) {
    const cleanedQuestion = String(question || '').trim()
    if (!cleanedQuestion) {
        return {
            answer: 'Please provide a question to answer.',
            sources: [],
            usedGroq: false,
        }
    }

    const documents = await getDocuments(cleanedQuestion)
    const context = documents.map((doc, index) => `Source ${index + 1}: ${doc.text}`).join('\n\n')
    const model = process.env.GROQ_RAG_MODEL || process.env.GROQ_MODEL || 'llama-3.1-8b-instant'

    if (!process.env.GROQ_API_KEY) {
        const fallbackAnswer = documents.length
            ? `The closest rulebook passage is:\n\n${documents[0].text}`
            : 'No relevant documents were found.'
        return {
            answer: fallbackAnswer,
            sources: documents,
            usedGroq: false,
        }
    }

    try {
        const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
        const response = await groq.chat.completions.create({
            model,
            temperature: 0.2,
            messages: [
                {
                    role: 'system',
                    content: 'You answer questions using only the supplied context. If the context does not contain enough information, say so clearly.',
                },
                {
                    role: 'user',
                    content: `Question: ${cleanedQuestion}\n\nContext:\n${context || 'No relevant context found.'}`,
                },
            ],
        })

        const rawAnswer = response.choices?.[0]?.message?.content || ''
        const normalizedAnswer = String(rawAnswer).trim()
        const fallbackAnswer = documents.length
            ? `The closest rulebook passage is:\n\n${documents[0].text}`
            : 'There is not enough information to answer the question.'
        const shouldUseFallback = !normalizedAnswer || /not enough information|cannot answer|no relevant context/i.test(normalizedAnswer)

        return {
            answer: shouldUseFallback ? fallbackAnswer : normalizedAnswer,
            sources: documents,
            usedGroq: true,
        }
    } catch (error) {
        return {
            answer: `Groq could not answer the question. Retrieved context:\n\n${context || 'No relevant context found.'}`,
            sources: documents,
            usedGroq: false,
            error: error.message,
        }
    }
}

module.exports = { answerQuestion }
