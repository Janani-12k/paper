import { useMemo, useState } from "react";

const ResearchResult = ({ response }) => {
  const parsedRaw = useMemo(() => {
    const raw = response?.raw_output;
    if (!raw) return {};
    if (typeof raw === 'object') return raw;
    try {
      let parsed = JSON.parse(raw);
      // handle double-encoded JSON strings
      let attempts = 0;
      while (typeof parsed === 'string' && attempts < 3) {
        try {
          parsed = JSON.parse(parsed);
        } catch {
          break;
        }
        attempts += 1;
      }
      return typeof parsed === 'object' && parsed !== null ? parsed : {};
    } catch {
      return {};
    }
  }, [response?.raw_output]);

  const findCitations = (resp, parsed) => {
    // Direct keys
    const direct = resp?.APA_citations || resp?.apa_citations || parsed?.APA_citations || parsed?.apa_citations;
    if (Array.isArray(direct) && direct.length) return direct;

    // Deep search for keys containing 'apa' or 'citation'
    const deepSearch = (obj, depth = 0) => {
      if (!obj || depth > 4) return null;
      if (Array.isArray(obj)) {
        // array of strings likely citations
        if (obj.length > 0 && obj.every(i => typeof i === 'string')) return obj;
      }
      if (typeof obj === 'object') {
        for (const k of Object.keys(obj)) {
          const lk = k.toLowerCase();
          if (lk.includes('apa') || lk.includes('citation')) {
            const v = obj[k];
            if (Array.isArray(v)) return v;
            if (typeof v === 'string') return [v];
          }
        }
        for (const k of Object.keys(obj)) {
          const found = deepSearch(obj[k], depth + 1);
          if (found) return found;
        }
      }
      return null;
    };

    const found = deepSearch(resp) || deepSearch(parsed) || deepSearch(response) || null;
    if (Array.isArray(found) && found.length) return found;

    // Fallback to localStorage (shared:apaCitations)
    try {
      const stored = localStorage.getItem('shared:apaCitations');
      if (stored) {
        const arr = JSON.parse(stored);
        if (Array.isArray(arr) && arr.length) return arr;
      }
    } catch {}

    return null;
  };

  const citations = useMemo(() => findCitations(response, parsedRaw), [response, parsedRaw]);
  const [showDebug, setShowDebug] = useState(false);

  const papers = useMemo(() => {
    const sources = Array.isArray(response?.sources) ? response.sources : Array.isArray(parsedRaw?.sources) ? parsedRaw.sources : [];
    const summaries = Array.isArray(response?.paper_summaries) ? response.paper_summaries : Array.isArray(parsedRaw?.paper_summaries) ? parsedRaw.paper_summaries : [];
    const pdfs = Array.isArray(response?.pdf_urls) ? response.pdf_urls : Array.isArray(parsedRaw?.pdf_urls) ? parsedRaw.pdf_urls : [];
    
    // Debug logging
    console.log('📄 ResearchResult - Processing papers:');
    console.log('  Sources:', sources);
    console.log('  Summaries:', summaries);
    console.log('  PDFs:', pdfs);
    
    const normalizeSource = (src) => {
      if (!src) return null;
      try {
        const u = new URL(src);
        const host = u.hostname.toLowerCase();
        const path = u.pathname + (u.search || '') + (u.hash || '');
        if (host.includes('arxiv.org')) {
          return `https://arxiv.org${path}`;
        }
        return `https://${u.host}${path}`;
      } catch {
        return src;
      }
    };
    const toPdf = (src) => {
      try {
        const u = new URL(src);
        const host = u.hostname.toLowerCase();
        if (host.includes('arxiv.org') && u.pathname.startsWith('/abs')) {
          const id = u.pathname.replace('/abs/', '');
          if (id) {
            return `https://arxiv.org/pdf/${id}.pdf`;
          }
        }
      } catch (e) { const _E = e }
      return null;
    };
    const detectType = (src) => {
      if (!src) return null;
      try {
        const u = new URL(src);
        const host = u.hostname.toLowerCase();
        const path = u.pathname.toLowerCase();
        
        if (host.includes('arxiv.org')) return 'arXiv';
        if (path.includes('arxiv')) return 'arXiv';
        if (host.includes('ieeexplore.ieee.org')) return 'IEEE';
        if (host.includes('ieee.org')) return 'IEEE';
        
        // If URL contains arxiv, it's likely arXiv
        if (src.toLowerCase().includes('arxiv')) return 'arXiv';
        
        return null;
      } catch {
        return null;
      }
    };
    const length = Math.max(sources.length, summaries.length, pdfs.length);
    const result = Array.from({ length }, (_, i) => ({
      source: normalizeSource(sources[i] || null),
      summary: summaries[i] || null,
      pdf: pdfs[i] || (sources[i] ? toPdf(sources[i]) : null) || null,
      type: detectType(sources[i] || null),
    }));
    
    console.log('📊 Processed papers:', result);
    return result;
  }, [response?.sources, response?.paper_summaries, response?.pdf_urls]);

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-xl font-semibold mb-4">Research Papers</h2>
        {papers.length === 0 ? (
          <p className="text-gray-600">No papers found</p>
        ) : (
          <div className="space-y-4">
            {papers.map((paper, idx) => (
              <div key={idx} className="space-y-2">
                {paper.summary && <p>{paper.summary}</p>}
                <div className="flex items-center flex-wrap gap-2">
                  {paper.type && (
                    <span className={`text-xs px-2 py-0.5 rounded-full ${paper.type === 'arXiv' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-700'}`}>
                      {paper.type}
                    </span>
                  )}
                  {paper.source && (
                    <a href={paper.source} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 underline">
                      Source
                    </a>
                  )}
                  {paper.pdf && (
                    <a href={paper.pdf} target="_blank" rel="noopener noreferrer" className="text-sm bg-slate-100 px-2 py-0.5 rounded-md">
                      PDF
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default ResearchResult;
