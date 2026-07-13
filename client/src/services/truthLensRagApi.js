import api from './api'

export const askTruthLensRag = async (question) => {
    const { data } = await api.post('/truthlens/ask', { question })
    return data
}
