const fs = require('fs/promises');
const path = require('path');

const evidenceDirectory = path.join(__dirname, '..', '..', 'data', 'ticket-evidence');
const priorities = new Set(['low', 'normal', 'high', 'urgent']);

function getEvidencePath(ticketId) {
  const safeId = String(ticketId);
  if (!/^[A-Za-z0-9_-]+$/.test(safeId)) {
    throw new Error('Invalid ticket ID for evidence storage.');
  }
  return path.join(evidenceDirectory, `${safeId}.json`);
}

async function readTicketEvidenceRecord(ticketId) {
  try {
    const contents = await fs.readFile(getEvidencePath(ticketId), 'utf8');
    const evidence = JSON.parse(contents);
    if (Array.isArray(evidence)) return { attachments: evidence, userPriority: null };
    if (!evidence || typeof evidence !== 'object' || !Array.isArray(evidence.attachments)) {
      throw new Error('Invalid ticket evidence data.');
    }
    return {
      attachments: evidence.attachments,
      userPriority: priorities.has(evidence.userPriority) ? evidence.userPriority : null,
      ticket: evidence.ticket || null,
    };
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function saveOfflineTicket(ticket, attachments) {
  const filePath = getEvidencePath(ticket.ticket_id);
  const evidence = {
    ticket,
    attachments,
    userPriority: priorities.has(ticket.priority) ? ticket.priority : null,
    storage: 'local-fallback',
  };
  await fs.mkdir(evidenceDirectory, { recursive: true });
  const temporaryPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(temporaryPath, JSON.stringify(evidence), { flag: 'wx' });
    await fs.rename(temporaryPath, filePath);
  } catch (error) {
    try {
      await fs.unlink(temporaryPath);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') {
        console.error('Unable to clean up temporary ticket evidence file:', cleanupError);
      }
    }
    throw error;
  }
}

async function listOfflineTickets() {
  let entries;
  try {
    entries = await fs.readdir(evidenceDirectory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }

  const tickets = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    try {
      const contents = await fs.readFile(path.join(evidenceDirectory, entry.name), 'utf8');
      const record = JSON.parse(contents);
      if (record?.storage === 'local-fallback' && record.ticket) {
        tickets.push({ ...record.ticket, attachments: record.attachments || [] });
      }
    } catch (error) {
      console.error(`Unable to read offline ticket record ${entry.name}:`, error);
    }
  }
  return tickets;
}

async function saveTicketEvidence(ticketId, { attachments = [], userPriority }) {
  const evidence = {
    attachments,
    userPriority: priorities.has(userPriority) ? userPriority : null,
  };
  if (evidence.attachments.length === 0 && !evidence.userPriority) return;

  const filePath = getEvidencePath(ticketId);
  await fs.mkdir(evidenceDirectory, { recursive: true });
  const temporaryPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(temporaryPath, JSON.stringify(evidence), { flag: 'wx' });
  await fs.rename(temporaryPath, filePath);
}

async function deleteTicketEvidence(ticketIds) {
  await Promise.all(ticketIds.map(async ticketId => {
    try {
      await fs.unlink(getEvidencePath(ticketId));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }));
}

module.exports = {
  saveTicketEvidence,
  saveOfflineTicket,
  listOfflineTickets,
  readTicketEvidenceRecord,
  deleteTicketEvidence,
};
