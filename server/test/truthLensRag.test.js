const assert = require('assert')
const { splitIntoChunks, rankChunks, retrieveRelevantChunks } = require('../src/services/truthLensRagService')
const { answerQuestion } = require('../src/services/ragService')

const text = [
    'Attendance policy. Students must maintain at least 75% attendance to be eligible to sit the final examination.',
    'Corporal punishment is prohibited in all school activities. Teachers may not hit or slap students.',
    'Every payment collected by the school must have an official receipt.',
].join('\n\n')

const chunks = splitIntoChunks(text, { maxChars: 220 })
assert.ok(chunks.length >= 2, 'expected multiple chunks from the sample policy text')

const ranked = rankChunks('What attendance level is required for the final exam?', chunks)
assert.ok(ranked.length > 0, 'expected at least one ranked chunk')
assert.ok(ranked[0].text.toLowerCase().includes('attendance'), 'expected attendance-related chunk to rank first')

async function run() {
    const retrieved = await retrieveRelevantChunks('What attendance level is required for the final exam?', { limit: 3 })
    assert.ok(Array.isArray(retrieved), 'expected retrieveRelevantChunks to return an array')

    const answer = await answerQuestion('What attendance level is required for the final exam?')
    assert.ok(answer && typeof answer.answer === 'string', 'expected answerQuestion to return a string answer')
    assert.ok(answer.sources.length > 0, 'expected answerQuestion to return at least one rule-backed source')
    assert.ok(/attendance|75|final examination/i.test(answer.answer), 'expected the answer to mention the attendance rule')
}

run().then(() => {
    console.log('truthLensRag test passed')
}).catch((error) => {
    console.error(error)
    process.exit(1)
})
