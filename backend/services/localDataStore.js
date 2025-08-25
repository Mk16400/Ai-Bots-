const fs = require('fs').promises;
const path = require('path');
const logger = require('../utils/logger');

class LocalDataStore {
  constructor() {
    this.dataDir = path.join(__dirname, '../data');
    this.ensureDataDirectory();
  }

  async ensureDataDirectory() {
    try {
      await fs.mkdir(this.dataDir, { recursive: true });
    } catch (error) {
      logger.error('Failed to create data directory:', error);
    }
  }

  getFilePath(collection) {
    return path.join(this.dataDir, `${collection}.json`);
  }

  async readCollection(collection) {
    try {
      const filePath = this.getFilePath(collection);
      const data = await fs.readFile(filePath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') {
        // File doesn't exist, return empty object
        return {};
      }
      throw error;
    }
  }

  async writeCollection(collection, data) {
    const filePath = this.getFilePath(collection);
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
  }

  async createDocument(collection, data) {
    try {
      const documents = await this.readCollection(collection);
      const id = `${collection}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const document = {
        ...data,
        id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      documents[id] = document;
      await this.writeCollection(collection, documents);
      
      logger.info(`Local document created in ${collection}: ${id}`);
      return id;
    } catch (error) {
      logger.error(`Local error creating document in ${collection}:`, error);
      throw error;
    }
  }

  async updateDocument(collection, docId, data) {
    try {
      const documents = await this.readCollection(collection);
      
      if (!documents[docId]) {
        throw new Error(`Document not found: ${docId}`);
      }
      
      documents[docId] = {
        ...documents[docId],
        ...data,
        updatedAt: new Date().toISOString()
      };
      
      await this.writeCollection(collection, documents);
      logger.info(`Local document updated in ${collection}: ${docId}`);
      return true;
    } catch (error) {
      logger.error(`Local error updating document ${docId} in ${collection}:`, error);
      throw error;
    }
  }

  async getDocument(collection, docId) {
    try {
      const documents = await this.readCollection(collection);
      const document = documents[docId];
      
      if (!document) {
        return null;
      }
      
      logger.info(`Local document retrieved from ${collection}: ${docId}`);
      return document;
    } catch (error) {
      logger.error(`Local error getting document ${docId} from ${collection}:`, error);
      throw error;
    }
  }

  async getDocuments(collection, filters = []) {
    try {
      const documents = await this.readCollection(collection);
      let documentArray = Object.values(documents);
      
      // Apply filters
      filters.forEach(filter => {
        documentArray = documentArray.filter(doc => {
          const value = doc[filter.field];
          switch (filter.operator) {
            case '==':
              return value === filter.value;
            case '!=':
              return value !== filter.value;
            case '>':
              return value > filter.value;
            case '>=':
              return value >= filter.value;
            case '<':
              return value < filter.value;
            case '<=':
              return value <= filter.value;
            case 'array-contains':
              return Array.isArray(value) && value.includes(filter.value);
            case 'in':
              return Array.isArray(filter.value) && filter.value.includes(value);
            default:
              return true;
          }
        });
      });
      
      logger.info(`Local documents retrieved from ${collection}: ${documentArray.length} items`);
      return documentArray;
    } catch (error) {
      logger.error(`Local error getting documents from ${collection}:`, error);
      throw error;
    }
  }

  async deleteDocument(collection, docId) {
    try {
      const documents = await this.readCollection(collection);
      
      if (!documents[docId]) {
        throw new Error(`Document not found: ${docId}`);
      }
      
      delete documents[docId];
      await this.writeCollection(collection, documents);
      
      logger.info(`Local document deleted from ${collection}: ${docId}`);
      return true;
    } catch (error) {
      logger.error(`Local error deleting document ${docId} from ${collection}:`, error);
      throw error;
    }
  }
}

// Create singleton instance
const localDataStore = new LocalDataStore();

module.exports = localDataStore;
