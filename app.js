document.addEventListener('DOMContentLoaded', () => {
    const searchForm = document.getElementById('search-form');
    const searchInput = document.getElementById('search-input');
    const loadingIndicator = document.getElementById('loading-indicator');
    const errorMessage = document.getElementById('error-message');
    const resultsContainer = document.getElementById('results-container');
    const resultsList = document.getElementById('results-list');

    // NCBI E-utilities API endpoints
    const ESEARCH_URL = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi';
    const ESUMMARY_URL = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi';

    searchForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const query = searchInput.value.trim();
        if (!query) return;

        // Reset UI
        hideError();
        hideResults();
        showLoading();

        try {
            await performSearch(query);
        } catch (error) {
            console.error('Search error:', error);
            showError(`An error occurred: ${error.message}`);
        } finally {
            hideLoading();
        }
    });

    async function performSearch(query) {
        // Step 1: Search for PMIDs
        const searchResponse = await fetch(`${ESEARCH_URL}?db=pubmed&term=${encodeURIComponent(query)}&retmode=json&retmax=15`);
        if (!searchResponse.ok) throw new Error('Failed to search PubMed.');
        
        const searchData = await searchResponse.json();
        const pmids = searchData.esearchresult.idlist;

        if (!pmids || pmids.length === 0) {
            showError('No papers found for your search query. Try different keywords.');
            return;
        }

        // Step 2: Fetch metadata for the found PMIDs
        const summaryResponse = await fetch(`${ESUMMARY_URL}?db=pubmed&id=${pmids.join(',')}&retmode=json`);
        if (!summaryResponse.ok) throw new Error('Failed to fetch paper details.');

        const summaryData = await summaryResponse.json();
        const results = summaryData.result;

        // Step 3: Parse results and render
        renderResults(pmids, results);
    }

    function renderResults(pmids, resultsData) {
        resultsList.innerHTML = '';
        let validResultsCount = 0;

        // Iterate through PMIDs maintaining order
        pmids.forEach(pmid => {
            const paper = resultsData[pmid];
            if (!paper) return;

            // Extract relevant info
            const title = paper.title || 'Untitled';
            const authors = paper.authors ? paper.authors.map(a => a.name).join(', ') : 'Unknown Authors';
            const journal = paper.source || 'Unknown Journal';
            const pubDate = paper.pubdate ? paper.pubdate.split(' ')[0] : 'Unknown Date';
            
            // Extract DOI
            let doi = null;
            if (paper.articleids) {
                const doiObj = paper.articleids.find(id => id.idtype === 'doi');
                if (doiObj) doi = doiObj.value;
            }

            const card = createPaperCard(title, authors, journal, pubDate, pmid, doi);
            resultsList.appendChild(card);
            validResultsCount++;
        });

        if (validResultsCount > 0) {
            showResults();
        } else {
            showError('Papers found, but details could not be loaded.');
        }
    }

    function createPaperCard(title, authors, journal, pubDate, pmid, doi) {
        const li = document.createElement('li');
        li.className = 'paper-card';

        // Process title to handle basic HTML tags sometimes returned by PubMed (like <i> or <b>)
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = title;
        const cleanTitle = tempDiv.textContent || tempDiv.innerText;

        // Determine Sci-Hub URL (fallback to just printing the DOI if none exists)
        const hasDoi = !!doi;
        const sciHubUrl = hasDoi ? `https://www.sci-hub.ru/${doi}` : '#';
        
        // Truncate authors if too long
        const displayAuthors = authors.length > 150 ? authors.substring(0, 147) + '...' : authors;

        li.innerHTML = `
            <div class="paper-title">${cleanTitle}</div>
            <div class="paper-authors">${displayAuthors}</div>
            <div class="paper-meta">
                <span class="paper-journal">${journal}</span>
                <span class="paper-date">${pubDate}</span>
                <span class="paper-pmid">PMID: ${pmid}</span>
                ${hasDoi ? `<span class="paper-doi">DOI: ${doi}</span>` : '<span class="paper-doi">No DOI Available</span>'}
            </div>
            <div class="download-action">
                <a href="${sciHubUrl}" 
                   target="_blank" 
                   rel="noopener noreferrer" 
                   class="download-link ${!hasDoi ? 'disabled' : ''}"
                   ${!hasDoi ? 'aria-disabled="true" onclick="return false;"' : ''}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                    </svg>
                    ${hasDoi ? 'Download via Sci-Hub' : 'Unavailable'}
                </a>
            </div>
        `;
        return li;
    }

    // UI Helpers
    function showLoading() { loadingIndicator.classList.remove('hidden'); }
    function hideLoading() { loadingIndicator.classList.add('hidden'); }
    function showError(msg) { 
        errorMessage.textContent = msg; 
        errorMessage.classList.remove('hidden'); 
    }
    function hideError() { errorMessage.classList.add('hidden'); }
    function showResults() { resultsContainer.classList.remove('hidden'); }
    function hideResults() { resultsContainer.classList.add('hidden'); }
});
