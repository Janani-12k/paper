/**
 * API Service for PaperVista Backend
 * All backend API calls are centralized here
 */

const API_BASE_URL = 'https://papervista.getmychecklist.xyz';

/**
 * Generic API fetch wrapper with error handling
 */
const apiFetch = async (endpoint, options = {}) => {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    // Parse response
    let data;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const textResponse = await response.text();
      data = textResponse ? { error: textResponse } : { error: 'Unknown error occurred' };
    }

    // Log for debugging
    console.log(`🔵 API ${options.method || 'GET'} ${endpoint}:`, {
      status: response.status,
      statusText: response.statusText,
      data,
    });

    if (!response.ok) {
      const errorMessage =
        data?.message ||
        data?.error ||
        data?.detail ||
        data?.error_message ||
        `API request failed with status ${response.status} (${response.statusText})`;
      throw new Error(errorMessage);
    }

    return data;
  } catch (error) {
    console.error(`🔴 API Error ${endpoint}:`, error);
    throw error;
  }
};

/**
 * 1. POST /research
 * Search research query
 * @param {string} query - Search query
 * @param {string} uid - User ID
 * @param {string|null} session_id - Session ID (null for new session)
 * @returns {Promise<Object>} Research results with session_id, title, overview, answer, conclusion, sources, etc.
 */
export const searchResearch = async (query, uid, session_id = null) => {
  return apiFetch('/research', {
    method: 'POST',
    body: JSON.stringify({
      query: query.trim(),
      uid,
      session_id,
    }),
  });
};

/**
 * 2. GET /sessions/user/{uid}
 * Fetch all sessions for a user
 * @param {string} uid - User ID
 * @returns {Promise<Array>} List of sessions
 */
export const getUserSessions = async (uid) => {
  return apiFetch(`/sessions/user/${uid}`);
};

/**
 * 3. GET /session/{session_id}
 * Fetch a single session with messages/history
 * @param {string} session_id - Session ID
 * @returns {Promise<Object>} Session details and messages
 */
export const getSession = async (session_id) => {
  return apiFetch(`/session/${session_id}`);
};

/**
 * 4. DELETE /session/{session_id}
 * Delete a session
 * @param {string} session_id - Session ID
 * @returns {Promise<Object>} Confirmation response
 */
export const deleteSession = async (session_id) => {
  return apiFetch(`/session/${session_id}`, {
    method: 'DELETE',
  });
};

/**
 * 5. POST /plagiarism
 * Upload a file and check plagiarism
 * Uses multipart/form-data (do not set Content-Type manually)
 * @param {File} file - Document file
 * @returns {Promise<Object>} Plagiarism results (scorePercent/score, matches, etc.)
 */
export const checkPlagiarism = async (file) => {
  const endpoint = '/plagiarism';
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: 'POST',
    body: formData,
  });

  let data;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? { error: text } : { error: 'Unknown error occurred' };
  }

  console.log(`🔵 API POST ${endpoint}:`, {
    status: response.status,
    statusText: response.statusText,
    data,
  });

  if (!response.ok) {
    const errorMessage =
      data?.message ||
      data?.error ||
      data?.detail ||
      `API request failed with status ${response.status} (${response.statusText})`;
    throw new Error(errorMessage);
  }

  return data;
};

/**
 * 6. Search arXiv papers
 * @param {string} query - Search query
 * @param {number} maxResults - Maximum number of results (default: 5)
 * @returns {Promise<Array>} arXiv papers formatted like backend response
 */
export const searchArxiv = async (query, maxResults = 5) => {
  try {
    // Use allorigins CORS proxy - more reliable than others
    const arxivUrl = `https://arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=0&max_results=${maxResults}&sortBy=relevance&sortOrder=descending`;
    const corsProxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(arxivUrl)}`;
    
    const response = await fetch(corsProxyUrl, {
      method: 'GET',
      headers: {
        'Accept': 'application/atom+xml',
      }
    });
    
    if (!response.ok) {
      console.warn(`CORS proxy returned status ${response.status}`);
      return [];
    }
    
    const xmlText = await response.text();
    
    if (!xmlText || xmlText.includes('ERROR') || !xmlText.includes('<entry>')) {
      console.warn('No valid arXiv data received');
      return [];
    }
    
    // Parse XML response using regex - more reliable than DOMParser
    const entryRegex = /<entry>[\s\S]*?<\/entry>/g;
    const entries = xmlText.match(entryRegex) || [];
    
    const papers = entries.slice(0, maxResults).map(entry => {
      try {
        // Extract ID
        const idMatch = entry.match(/<id>(.*?)<\/id>/);
        if (!idMatch) return null;
        
        let arxivId = idMatch[1].trim();
        // Clean up the arxiv ID format
        arxivId = arxivId.split('/abs/')[1] || arxivId.split('/').pop() || arxivId;
        
        if (!arxivId) return null;
        
        // Extract title
        const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
        let title = titleMatch ? titleMatch[1].trim() : 'Untitled';
        title = title.replace(/\s+/g, ' ').substring(0, 200);
        
        // Extract summary
        const summaryMatch = entry.match(/<summary>([\s\S]*?)<\/summary>/);
        let summary = summaryMatch ? summaryMatch[1].trim() : title;
        summary = summary.replace(/\s+/g, ' ').substring(0, 400);
        
        // Extract published date
        const pubMatch = entry.match(/<published>([\s\S]*?)<\/published>/);
        const published = pubMatch ? pubMatch[1].trim() : '';
        
        const arxivUrl = `https://arxiv.org/abs/${arxivId}`;
        
        return {
          source: arxivUrl,
          summary: summary,
          pdf: `https://arxiv.org/pdf/${arxivId}.pdf`,
          type: 'arXiv',
          title: title,
          published: published
        };
      } catch (e) {
        console.warn('Error parsing arXiv entry:', e);
        return null;
      }
    }).filter(p => p !== null);
    
    console.log(`✅ arXiv search found ${papers.length} papers for query: "${query}"`);
    if (papers.length > 0) {
      console.log('📄 arXiv papers:', papers);
    }
    return papers;
  } catch (error) {
    console.error('🔴 arXiv search error:', error);
    // Try alternative proxy if first one fails
    try {
      const arxivUrl = `https://arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=0&max_results=${maxResults}&sortBy=relevance&sortOrder=descending`;
      const altProxy = `https://cors.bridged.cc/${arxivUrl}`;
      
      const response = await fetch(altProxy);
      if (!response.ok) return [];
      
      const xmlText = await response.text();
      if (!xmlText.includes('<entry>')) return [];
      
      const entryRegex = /<entry>[\s\S]*?<\/entry>/g;
      const entries = xmlText.match(entryRegex) || [];
      
      const papers = entries.slice(0, maxResults).map(entry => {
        const idMatch = entry.match(/<id>(.*?)<\/id>/);
        if (!idMatch) return null;
        const arxivId = idMatch[1].split('/abs/')[1] || idMatch[1].split('/').pop();
        const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
        const summaryMatch = entry.match(/<summary>([\s\S]*?)<\/summary>/);
        
        return {
          source: `https://arxiv.org/abs/${arxivId}`,
          summary: summaryMatch ? summaryMatch[1].trim().replace(/\s+/g, ' ').substring(0, 400) : titleMatch[1].trim(),
          pdf: `https://arxiv.org/pdf/${arxivId}.pdf`,
          type: 'arXiv'
        };
      }).filter(p => p !== null);
      
      console.log(`✅ Alternative proxy: Found ${papers.length} arXiv papers`);
      return papers;
    } catch (altError) {
      console.error('🔴 Both proxies failed:', altError);
      return [];
    }
  }
};

