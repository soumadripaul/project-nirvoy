export const formatDate = (value) => new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
}).format(new Date(value))

export const statusClass = (status) => status.toLowerCase().replaceAll(' ', '-')
