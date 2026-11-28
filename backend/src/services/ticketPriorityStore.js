const fs = require('fs/promises');
const path = require('path');

const priorityFile = path.join(__dirname, '..', '..', 'data', 'ticket-priorities.json');
const validPriorities = new Set(['low', 'normal', 'high', 'urgent']);
let prioritiesByTicket = null;
let loadPromise = null;
let writePromise = Promise.resolve();

async function loadPriorities() {
  if (prioritiesByTicket) return prioritiesByTicket;
  if (!loadPromise) {
    loadPromise = fs.readFile(priorityFile, 'utf8')
      .then(contents => {
        const parsed = JSON.parse(contents);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Invalid ticket priorities data.');
        }
        prioritiesByTicket = Object.fromEntries(
          Object.entries(parsed).filter(([, priority]) => validPriorities.has(priority))
        );
      })
      .catch(error => {
        if (error.code !== 'ENOENT') throw error;
        prioritiesByTicket = {};
      });
  }
  await loadPromise;
  return prioritiesByTicket;
}

async function persistPriorities() {
  const priorities = await loadPriorities();
  const contents = JSON.stringify(priorities);
  const temporaryPath = `${priorityFile}.${process.pid}.${Date.now()}.tmp`;
  await fs.mkdir(path.dirname(priorityFile), { recursive: true });
  await fs.writeFile(temporaryPath, contents, { flag: 'wx' });
  await fs.rename(temporaryPath, priorityFile);
}

async function setTicketPriority(ticketId, priority) {
  if (!validPriorities.has(priority)) throw new Error('Invalid ticket priority.');
  const priorities = await loadPriorities();
  priorities[String(ticketId)] = priority;
  writePromise = writePromise.catch(() => {}).then(persistPriorities);
  await writePromise;
}

async function setTicketPriorities(entries) {
  const priorities = await loadPriorities();
  let changed = false;
  for (const [ticketId, priority] of entries) {
    if (!priorities[String(ticketId)] && validPriorities.has(priority)) {
      priorities[String(ticketId)] = priority;
      changed = true;
    }
  }
  if (!changed) return;
  writePromise = writePromise.catch(() => {}).then(persistPriorities);
  await writePromise;
}

async function getTicketPriorities(ticketIds) {
  const priorities = await loadPriorities();
  return new Map(ticketIds.flatMap(ticketId => {
    const priority = priorities[String(ticketId)];
    return priority ? [[String(ticketId), priority]] : [];
  }));
}

async function deleteTicketPriorities(ticketIds) {
  const priorities = await loadPriorities();
  ticketIds.forEach(ticketId => delete priorities[String(ticketId)]);
  writePromise = writePromise.catch(() => {}).then(persistPriorities);
  await writePromise;
}

module.exports = {
  setTicketPriority,
  setTicketPriorities,
  getTicketPriorities,
  deleteTicketPriorities,
};
