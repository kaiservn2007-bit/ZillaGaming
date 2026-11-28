const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const USERS_FILE = path.resolve(__dirname, '../../data/users.json');

function readUsers() {
  const contents = fs.readFileSync(USERS_FILE, 'utf8');
  const users = JSON.parse(contents);
  if (!Array.isArray(users)) throw new Error('User store must contain a JSON array.');
  return users;
}

function writeUsers(users) {
  const temporaryFile = `${USERS_FILE}.${process.pid}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temporaryFile, `${JSON.stringify(users, null, 2)}\n`, 'utf8');
    fs.renameSync(temporaryFile, USERS_FILE);
  } catch (error) {
    if (fs.existsSync(temporaryFile)) fs.unlinkSync(temporaryFile);
    throw error;
  }
}

function listUsers() {
  return readUsers();
}

function findUserByEmail(email) {
  return readUsers().find(user => user.email.toLowerCase() === email.toLowerCase()) || null;
}

function findUserById(userId) {
  return readUsers().find(user => String(user.user_id) === String(userId)) || null;
}

function createUser(user) {
  const users = readUsers();
  if (users.some(existing => existing.email.toLowerCase() === user.email.toLowerCase())) return null;
  users.push(user);
  writeUsers(users);
  return user;
}

function updateUser(userId, updates) {
  const users = readUsers();
  const index = users.findIndex(user => String(user.user_id) === String(userId));
  if (index < 0) return null;
  users[index] = { ...users[index], ...updates };
  writeUsers(users);
  return users[index];
}

function deleteUser(userId) {
  const users = readUsers();
  const remaining = users.filter(user => String(user.user_id) !== String(userId));
  if (remaining.length === users.length) return false;
  writeUsers(remaining);
  return true;
}

module.exports = {
  listUsers,
  findUserByEmail,
  findUserById,
  createUser,
  updateUser,
  deleteUser,
};
