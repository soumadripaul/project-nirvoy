const crypto = require('crypto')

const id = (prefix) => `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`

const studyShieldStore = {
  curricula: [
    {
      id: 'nctb-science-8-2026',
      name: 'NCTB Grade 8 Science', version: '2026', active: true,
      materials: [
        { id: 'SCI-CH1', type: 'textbook', title: 'Science · Chapter 1: Classification of Life', chapter: 'Chapter 1', version: '2026', text: 'Characteristics of living organisms. Five-kingdom classification. Scientific naming and classification keys. Enrichment: history of early microscopes.' },
        { id: 'SCI-CH2', type: 'textbook', title: 'Science · Chapter 2: Growth and Heredity', chapter: 'Chapter 2', version: '2026', text: 'Cell division and growth. Genes, chromosomes, inherited traits and variation. Human reproductive health is excluded from the first-term examination.' },
        { id: 'SCI-CH3', type: 'textbook', title: 'Science · Chapter 3: Diffusion and Osmosis', chapter: 'Chapter 3', version: '2026', text: 'Diffusion, osmosis, concentration gradient and movement across a semi-permeable membrane. Practical investigation of osmosis in plant tissue.' },
        { id: 'SCI-PQ-24', type: 'past_question', title: 'Grade 8 Science First Term Questions', chapter: 'Past questions 2022–2025', version: '2025', text: 'Define osmosis and explain it with a plant-cell example. Compare diffusion and osmosis. Explain inherited and acquired traits. Use a classification key. Compare diffusion and osmosis. Explain inherited and acquired traits.' },
      ],
    },
    {
      id: 'nctb-science-8-2025',
      name: 'NCTB Grade 8 Science', version: '2025', active: false,
      materials: [
        { id: 'SCI25-CH1', type: 'textbook', title: 'Science · Living World', chapter: 'Chapter 1', version: '2025', text: 'Classification of organisms, binomial nomenclature and classification keys.' },
        { id: 'SCI25-PQ', type: 'past_question', title: 'Science annual questions', chapter: 'Past questions', version: '2025', text: 'Describe binomial nomenclature. Construct a classification key. Describe binomial nomenclature.' },
      ],
    },
  ],
  analyses: new Map(),
  plans: new Map(),
  makeId: id,
}

module.exports = { studyShieldStore }
