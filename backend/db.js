// ============================================================
// Simple JSON File Database (replaces MongoDB)
// ============================================================
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'db-data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function getFilePath(collection) {
  return path.join(DATA_DIR, collection + '.json');
}

function readCollection(collection) {
  const filePath = getFilePath(collection);
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeCollection(collection, data) {
  const filePath = getFilePath(collection);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

// Generate a simple unique ID
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// ============================================================
// DB API — mimics basic MongoDB operations
// ============================================================
const db = {
  // Find all documents, optionally filtered
  find(collection, filter = {}) {
    let docs = readCollection(collection);
    for (const [key, val] of Object.entries(filter)) {
      if (val && typeof val === 'object' && (val.$gte || val.$lt || val.$gt || val.$ne || val.$in)) {
        // Handle special operators
        docs = docs.filter(doc => {
          let match = true;
          if (val.$gte) match = match && new Date(doc[key]) >= new Date(val.$gte);
          if (val.$lt) match = match && new Date(doc[key]) < new Date(val.$lt);
          if (val.$gt) match = match && doc[key] > val.$gt;
          if (val.$ne) match = match && doc[key] !== val.$ne;
          if (val.$in) match = match && val.$in.includes(doc[key]);
          return match;
        });
      } else {
        docs = docs.filter(doc => doc[key] === val);
      }
    }
    return docs;
  },

  // Find one document
  findOne(collection, filter = {}) {
    const docs = db.find(collection, filter);
    return docs[0] || null;
  },

  // Find by _id
  findById(collection, id) {
    return db.findOne(collection, { _id: id });
  },

  // Insert a document
  insert(collection, doc) {
    const docs = readCollection(collection);
    if (!doc._id) doc._id = generateId();
    doc.createdAt = new Date().toISOString();
    doc.updatedAt = new Date().toISOString();
    docs.push(doc);
    writeCollection(collection, docs);
    return doc;
  },

  // Update a document by _id
  update(collection, id, updates) {
    const docs = readCollection(collection);
    const idx = docs.findIndex(d => d._id === id);
    if (idx === -1) return null;
    Object.assign(docs[idx], updates, { updatedAt: new Date().toISOString() });
    writeCollection(collection, docs);
    return docs[idx];
  },

  // Delete a document by _id
  remove(collection, id) {
    const docs = readCollection(collection);
    const idx = docs.findIndex(d => d._id === id);
    if (idx === -1) return null;
    const removed = docs.splice(idx, 1)[0];
    writeCollection(collection, docs);
    return removed;
  },

  // Upsert by a key
  upsert(collection, filterKey, filterVal, doc) {
    const docs = readCollection(collection);
    const idx = docs.findIndex(d => d[filterKey] === filterVal);
    if (idx === -1) {
      if (!doc._id) doc._id = generateId();
      doc.createdAt = new Date().toISOString();
      doc.updatedAt = new Date().toISOString();
      docs.push(doc);
    } else {
      Object.assign(docs[idx], doc, { updatedAt: new Date().toISOString() });
    }
    writeCollection(collection, docs);
  },

  // Count documents matching a filter
  count(collection, filter = {}) {
    return db.find(collection, filter).length;
  },

  // Sort helper
  sort(docs, field, order = 1) {
    return docs.sort((a, b) => {
      if (a[field] < b[field]) return -1 * order;
      if (a[field] > b[field]) return 1 * order;
      return 0;
    });
  }
};

module.exports = db;
