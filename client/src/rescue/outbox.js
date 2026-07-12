const DB_NAME = 'rescueflare-offline'
const STORE_NAME = 'sos-outbox'

const openDb = () => new Promise((resolve, reject) => {
  const request = indexedDB.open(DB_NAME, 1)
  request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: 'eventId' })
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})

const transact = async (mode, operation) => {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode)
    const request = operation(transaction.objectStore(STORE_NAME))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    transaction.oncomplete = () => db.close()
  })
}

export const queueAlert = (incident) => transact('readwrite', (store) => store.put(incident))
export const removeQueuedAlert = (eventId) => transact('readwrite', (store) => store.delete(eventId))
export const getQueuedAlerts = () => transact('readonly', (store) => store.getAll())
