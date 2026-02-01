import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { checkPlagiarism } from '../services/api';

const PlagiarismCheck = () => {
  const [file, setFile] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0] || null;
    if (selected) {
      const allowed = ['.pdf', '.txt', '.docx'];
      const ext = selected.name.slice(selected.name.lastIndexOf('.')).toLowerCase();
      if (!allowed.includes(ext)) {
        alert('Only PDF, TXT, or DOCX files are allowed');
        e.target.value = '';
        return;
      }
    }
    setError(null);
    setResults(null);
    setFile(selected);
  };

  const handleCheck = async () => {
    if (!file || isChecking) return;
    setIsChecking(true);
    setError(null);
    try {
      const data = await checkPlagiarism(file);
      setResults(data);
    } catch (err) {
      console.error('Plagiarism check error:', err);
      setError('Plagiarism check failed. Please try again.');
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-12">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-10">
        <h2 className="text-2xl font-bold text-center mb-8">
          Plagiarism Checker
        </h2>

        <label className="block mb-4 font-medium">
          Upload File (PDF / TXT / DOCX)
        </label>

        <input
          type="file"
          accept=".pdf,.txt,.docx"
          onChange={handleFileChange}
          disabled={isChecking}
        />

        {file && (
          <p className="mt-2 text-sm text-gray-600">
            Selected: <span className="font-medium">{file.name}</span>
          </p>
        )}

        <button
          onClick={handleCheck}
          disabled={!file || isChecking}
          className="mt-6 w-full bg-primary-600 hover:bg-primary-700 disabled:opacity-60 disabled:cursor-not-allowed text-white py-3 rounded-lg transition"
        >
          {isChecking ? 'Analyzing document...' : 'Check Plagiarism'}
        </button>

        {error && (
          <p className="mt-4 text-sm text-red-600 font-medium">
            {error}
          </p>
        )}

        {results && (
          <div className="mt-8 border-t pt-6 space-y-4">
            <div>
              <p className="text-lg font-semibold">Plagiarism Score</p>
              <p className="text-3xl font-bold text-red-600">
                {(typeof results.scorePercent === 'number' ? results.scorePercent : results.score) ?? 0}%
              </p>
            </div>

            <button
              onClick={() =>
                navigate('/plagiarism-template', {
                  state: results,
                })
              }
              className="w-full border-2 border-primary-600 text-primary-600 py-3 rounded-lg hover:bg-primary-50 transition"
            >
              View Detailed Highlighted Report
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PlagiarismCheck;
