const { studyShieldStore } = require('../lib/studyShieldStore')
const service = require('../services/studyShieldService')

const fail = (response, error) => response.status(error.status || 500).json({ error: error.message })
async function analyze(request, response) { try { return response.status(201).json(await service.analyze(request.body)) } catch (error) { return fail(response, error) } }
function curricula(_request, response) { response.json(studyShieldStore.curricula.map(({ materials, ...item }) => ({ ...item, materialCount: materials.length }))) }
function analysis(request, response) { const item = studyShieldStore.analyses.get(request.params.id); return item ? response.json(item) : response.status(404).json({ error: 'Analysis not found.' }) }
function createPlan(request, response) { try { const item = studyShieldStore.analyses.get(request.params.id); if (!item) return response.status(404).json({ error: 'Analysis not found.' }); return response.status(201).json(service.makePlan(item, request.body)) } catch (error) { return fail(response, error) } }
function approve(request, response) { const plan = studyShieldStore.plans.get(request.params.id); if (!plan) return response.status(404).json({ error: 'Plan not found.' }); plan.status = 'active'; plan.approvedAt = new Date().toISOString(); const analysisItem = studyShieldStore.analyses.get(plan.analysisId); if (analysisItem) analysisItem.status = 'approved'; return response.json(plan) }
function updateSession(request, response) { try { const plan = studyShieldStore.plans.get(request.params.id); if (!plan) return response.status(404).json({ error: 'Plan not found.' }); return response.json(service.updateSession(plan, request.params.sessionId, request.body)) } catch (error) { return fail(response, error) } }
function exportCalendar(request, response) { const plan = studyShieldStore.plans.get(request.params.id); if (!plan) return response.status(404).json({ error: 'Plan not found.' }); response.type('text/calendar').attachment(`studyshield-${plan.testDate}.ics`).send(service.calendar(plan)) }

module.exports = { analyze, curricula, analysis, createPlan, approve, updateSession, exportCalendar }
