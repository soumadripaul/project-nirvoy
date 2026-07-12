export const categories = [
  { name: 'Tiffin Theft', icon: '🥡', color: '#ec6b4f' },
  { name: 'Bribes', icon: '৳', color: '#d5a332' },
  { name: 'Syllabus Bloat', icon: '≡', color: '#7876d9' },
  { name: 'Seat Abuse', icon: '♟', color: '#3f9d8c' },
  { name: 'False Rules', icon: '§', color: '#ce5f84' },
]

export const emptyDashboard = {
  strikes: 0,
  strikesLeft: 3,
  totalReports: 0,
  categories: Object.fromEntries(categories.map(({ name }) => [name, 0])),
}
