import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Search, MessageSquare, History } from 'lucide-react';
import SearchHistory from '../components/SearchHistory';
import SessionHistory from '../components/SessionHistory';
import { searchResearch, getSession } from '../services/api';
import { useAuth } from '../context/AuthContext';

const SearchPage = () => {
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const initialQuery = queryParams.get('q') || '';
  const { user } = useAuth();

  // 🔹 API states
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sessionId, setSessionId] = useState(null);
  const [sessionDetails, setSessionDetails] = useState(null);
  const [loadingSession, setLoadingSession] = useState(false);

  // 🔹 Search
  const [searchHistory, setSearchHistory] = useState([]);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState('search'); // 'search' or 'sessions'

  const uid = user?.id || 'user_1';

  // 🔹 Load search history
  useEffect(() => {
    const savedHistory = localStorage.getItem('searchHistory');
    if (savedHistory) {
      setSearchHistory(JSON.parse(savedHistory));
    }
  }, []);

  // 🔹 Save search history
  useEffect(() => {
    localStorage.setItem('searchHistory', JSON.stringify(searchHistory));
  }, [searchHistory]);

  // 🔹 Load session details when session is selected
  useEffect(() => {
    if (sessionId) {
      loadSessionDetails(sessionId);
    } else {
      setSessionDetails(null);
    }
  }, [sessionId]);

  const loadSessionDetails = async (sid) => {
    if (!sid) return;
    
    setLoadingSession(true);
    try {
      const data = await getSession(sid);
      setSessionDetails(data);
      console.log('✅ Session loaded:', data);
    } catch (err) {
      console.error('🔴 Error loading session:', err);
      // Don't show error to user, just log it
    } finally {
      setLoadingSession(false);
    }
  };

  // 🔹 Handle session selection from SessionHistory
  const handleSessionSelect = (selectedSessionId) => {
    if (selectedSessionId) {
      setSessionId(selectedSessionId);
      setActiveTab('search');
      // Load session details will be triggered by useEffect
    } else {
      // Clear session
      setSessionId(null);
      setSessionDetails(null);
      setResult(null);
    }
  };

  // 🔹 MAIN API FUNCTION - POST /research
  const handleSearch = async (query) => {
    if (!query || !query.trim()) return;

    if (!searchHistory.includes(query.trim())) {
      const newHistory = [query.trim(), ...searchHistory.slice(0, 9)];
      setSearchHistory(newHistory);
    }

    setSearchQuery(query);
    setSearchInput(query); // Update input field
    setLoading(true);
    setError('');
    setResult(null);

    try {
      // Use backend search - backend returns both IEEE and arXiv papers
      const data = await searchResearch(query.trim(), uid, sessionId);

      console.log('🔍 Full backend response:', data);
      console.log('  - Sources:', data?.sources);
      console.log('  - Paper summaries:', data?.paper_summaries);
      console.log('  - PDF URLs:', data?.pdf_urls);

      // Store session_id for subsequent requests
      if (data.session_id) {
        setSessionId(data.session_id);
        // Load session details after search
        loadSessionDetails(data.session_id);
      }

      // Set result with all response fields
      setResult(data);
      console.log('✅ Search successful! Results:', data);

    } catch (err) {
      // Show backend error message if available, otherwise generic message
      console.error('🔴 Search Error:', err);
      setError(err.message || 'Something went wrong while searching');
    } finally {
      setLoading(false);
    }
  };

  // 🔹 Click from history
  const handleSelectHistory = (item) => {
    handleSearch(item);
  };

  // 🔹 Clear history
  const handleClearHistory = () => {
    setSearchHistory([]);
    localStorage.removeItem('searchHistory');
  };

  // 🔹 Auto search from URL (?q=)
  useEffect(() => {
    if (initialQuery && searchHistory.length === 0) {
      handleSearch(initialQuery);
    }
  }, [initialQuery]);

  // 🔹 Handle search input
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchInput.trim()) {
      handleSearch(searchInput.trim());
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSearchSubmit(e);
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex gap-6">

        {/* 🔹 Left Sidebar - Search History & Sessions */}
        <div className="w-64 space-y-4">
          {/* Tabs for Search History and Sessions */}
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setActiveTab('search')}
              className={`flex-1 px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === 'search'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <History className="h-4 w-4 inline mr-1" />
              History
            </button>
            <button
              onClick={() => setActiveTab('sessions')}
              className={`flex-1 px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === 'sessions'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <MessageSquare className="h-4 w-4 inline mr-1" />
              Sessions
            </button>
          </div>

          {/* Search History Tab */}
          {activeTab === 'search' && (
            <SearchHistory
              history={searchHistory}
              onSelectHistory={handleSelectHistory}
              onClearHistory={handleClearHistory}
            />
          )}

          {/* Sessions Tab */}
          {activeTab === 'sessions' && (
            <SessionHistory
              onSelectSession={handleSessionSelect}
              currentSessionId={sessionId}
            />
          )}
        </div>

        {/* 🔹 Search + Results */}
        <div className="flex-1">
          {/* 🔹 Search Input Box */}
          <div className="mb-6">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search research papers... (e.g., machine learning, AI, deep learning)"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyPress={handleKeyPress}
                className="w-full pl-12 pr-32 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
              />
              <button
                type="submit"
                disabled={loading || !searchInput.trim()}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Searching...' : 'Search'}
              </button>
            </form>
          </div>

          {/* 🔹 Search Results Area */}
          <div className="mt-6">
            {(loading || error || result) && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">

                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Search Results
                </h3>

                {loading && (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                    <p className="text-gray-600">Loading research results...</p>
                  </div>
                )}
                
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <p className="text-red-700 font-medium">Error</p>
                    <p className="text-red-600 text-sm mt-1">{error}</p>
                  </div>
                )}

                {result && (
                  <div className="space-y-6">
                    {/* Session Info */}
                    {sessionId && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                        <p className="text-sm text-blue-700">
                          <span className="font-medium">Session ID:</span> {sessionId}
                          {sessionDetails && (
                            <span className="ml-4">
                              <span className="font-medium">Messages:</span> {sessionDetails.messages?.length || sessionDetails.message_count || 0}
                            </span>
                          )}
                        </p>
                      </div>
                    )}

                    {/* Title */}
                    <div>
                      <h4 className="text-2xl font-bold text-gray-900 mb-2">
                        {result.title || 'Research Results'}
                      </h4>
                    </div>

                    {/* Metadata */}
                    {(result.confidence_level || result.message_count !== undefined) && (
                      <div className="flex gap-4 text-sm text-gray-600">
                        {result.confidence_level && (
                          <span className="bg-blue-50 text-blue-700 px-3 py-1 rounded-full">
                            Confidence: {result.confidence_level}
                          </span>
                        )}
                        {result.message_count !== undefined && (
                          <span className="bg-gray-50 text-gray-700 px-3 py-1 rounded-full">
                            Messages: {result.message_count}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Overview */}
                    {result.overview && (
                      <div>
                        <h5 className="text-lg font-semibold text-gray-900 mb-2">Overview</h5>
                        <p className="text-gray-700 leading-relaxed">
                          {result.overview}
                        </p>
                      </div>
                    )}

                    {/* Answer */}
                    {result.answer && (
                      <div>
                        <h5 className="text-lg font-semibold text-gray-900 mb-2">Answer</h5>
                        <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">
                          {result.answer}
                        </p>
                      </div>
                    )}

                    {/* Conclusion */}
                    {result.conclusion && (
                      <div>
                        <h5 className="text-lg font-semibold text-gray-900 mb-2">Conclusion</h5>
                        <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">
                          {result.conclusion}
                        </p>
                      </div>
                    )}

                    {/* Sources */}
                    {result.sources && result.sources.length > 0 && (
                      <div>
                        <h5 className="text-lg font-semibold text-gray-900 mb-3">Sources</h5>
                        <ul className="space-y-2">
                          {result.sources.map((source, index) => (
                            <li key={index} className="flex items-start gap-2">
                              <span className="text-blue-600 mt-1.5">•</span>
                              <a
                                href={source}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:text-blue-800 hover:underline break-all"
                              >
                                {source}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SearchPage;
