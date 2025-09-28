// ==UserScript==
// @name         Urban Dictionary Vote Restoration
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Restore historical vote counts on Urban Dictionary using Wayback Machine data
// @author       Urban Dictionary Community
// @match        https://www.urbandictionary.com/define.php?term=*
// @match        https://www.urbandictionary.com/browse.php*
// @match        https://www.urbandictionary.com/random.php*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';

    // Debug configuration
    const DEBUG = {
        enabled: true,
        level: 'debug', // Changed to 'debug' for more verbose logging
        showUI: true, // Show debug panel on page
        logToConsole: true,
        logToUI: true
    };

    // Debug logging function
    function debugLog(level, message, data = null) {
        if (!DEBUG.enabled) return;
        
        const levels = { debug: 0, info: 1, warn: 2, error: 3 };
        if (levels[level] < levels[DEBUG.level]) return;
        
        const timestamp = new Date().toISOString();
        const logMessage = `[UD Vote Restore ${level.toUpperCase()}] ${timestamp}: ${message}`;
        
        if (DEBUG.logToConsole) {
            if (data) {
                console.log(logMessage, data);
            } else {
                console.log(logMessage);
            }
        }
        
        if (DEBUG.logToUI && DEBUG.showUI) {
            addDebugLog(level, message, data);
        }
    }

    // Configuration
    const CONFIG = {
        CACHE_TTL: 24 * 60 * 60 * 1000, // 24 hours in milliseconds
        MAX_CONCURRENT_REQUESTS: 2, // Reduced to avoid overwhelming Wayback Machine
        REQUEST_DELAY: 1000, // Increased delay to respect rate limits
        TIMEOUT: 30000, // Increased to 30 seconds for archived pages
        PRE_2022_CUTOFF: '20220101', // Cutoff date for definitions with vote data
        STABLE_EXTRACTION_CUTOFF: '20180101' // Pre-2018 archives have stable data
    };

    // Debug UI management
    let debugPanel = null;
    let debugLogs = [];

    function createDebugPanel() {
        if (debugPanel) return debugPanel;
        
        debugPanel = document.createElement('div');
        debugPanel.id = 'ud-vote-restore-debug';
        debugPanel.style.cssText = `
            position: fixed;
            top: 10px;
            right: 10px;
            width: 400px;
            max-height: 500px;
            background: rgba(0, 0, 0, 0.9);
            color: white;
            font-family: monospace;
            font-size: 12px;
            padding: 10px;
            border-radius: 5px;
            z-index: 10000;
            overflow-y: auto;
            border: 2px solid #ff6b6b;
        `;
        
        const header = document.createElement('div');
        header.innerHTML = '<strong>UD Vote Restore Debug</strong> <button id="debug-close" style="float:right;background:#ff6b6b;color:white;border:none;padding:2px 6px;cursor:pointer;">X</button>';
        debugPanel.appendChild(header);
        
        const logContainer = document.createElement('div');
        logContainer.id = 'debug-logs';
        logContainer.style.cssText = 'margin-top: 10px; max-height: 400px; overflow-y: auto;';
        debugPanel.appendChild(logContainer);
        
        const closeBtn = debugPanel.querySelector('#debug-close');
        closeBtn.onclick = () => debugPanel.remove();
        
        document.body.appendChild(debugPanel);
        return debugPanel;
    }

    function addDebugLog(level, message, data = null) {
        if (!DEBUG.showUI) return;
        
        if (!debugPanel) {
            createDebugPanel();
        }
        
        const logEntry = document.createElement('div');
        logEntry.style.cssText = `
            margin: 2px 0;
            padding: 2px;
            border-left: 3px solid ${level === 'error' ? '#ff6b6b' : level === 'warn' ? '#ffd93d' : level === 'info' ? '#6bcf7f' : '#4dabf7'};
            padding-left: 5px;
        `;
        
        const timestamp = new Date().toLocaleTimeString();
        logEntry.innerHTML = `<span style="color: #aaa;">${timestamp}</span> <span style="color: ${level === 'error' ? '#ff6b6b' : level === 'warn' ? '#ffd93d' : level === 'info' ? '#6bcf7f' : '#4dabf7'};">[${level.toUpperCase()}]</span> ${message}`;
        
        if (data) {
            const dataDiv = document.createElement('div');
            dataDiv.style.cssText = 'margin-left: 10px; color: #ccc; font-size: 11px;';
            dataDiv.textContent = typeof data === 'object' ? JSON.stringify(data, null, 2) : String(data);
            logEntry.appendChild(dataDiv);
        }
        
        const logContainer = debugPanel.querySelector('#debug-logs');
        logContainer.appendChild(logEntry);
        logContainer.scrollTop = logContainer.scrollHeight;
        
        // Keep only last 50 logs
        if (logContainer.children.length > 50) {
            logContainer.removeChild(logContainer.firstChild);
        }
    }

    // Cache for storing results
    const cache = {
        get: (key) => {
            try {
                const data = GM_getValue(key, null);
                if (data && data.timestamp && (Date.now() - data.timestamp) < CONFIG.CACHE_TTL) {
                    debugLog('debug', `Cache hit for key: ${key}`, data);
                    return data.value;
                }
                debugLog('debug', `Cache miss for key: ${key}`);
                return null;
            } catch (error) {
                debugLog('error', 'Cache get error', error);
                return null;
            }
        },
        set: (key, value) => {
            try {
                GM_setValue(key, {
                    value: value,
                    timestamp: Date.now()
                });
                debugLog('debug', `Cache set for key: ${key}`, value);
            } catch (error) {
                debugLog('error', 'Cache set error', error);
            }
        }
    };

    // Request queue management
    let requestQueue = [];
    let activeRequests = 0;

    // Function to make HTTP requests with queue management
    function makeRequest(url, options = {}) {
        debugLog('debug', `Making request to: ${url}`);
        
        return new Promise((resolve, reject) => {
            const request = () => {
                if (activeRequests >= CONFIG.MAX_CONCURRENT_REQUESTS) {
                    debugLog('debug', `Request queued: ${url}`);
                    requestQueue.push(request);
                    return;
                }

                activeRequests++;
                debugLog('debug', `Active requests: ${activeRequests}`);
                
                GM_xmlhttpRequest({
                    method: 'GET',
                    url: url,
                    timeout: CONFIG.TIMEOUT,
                    onload: function(response) {
                        activeRequests--;
                        debugLog('debug', `Request completed: ${url}`, { status: response.status, length: response.responseText?.length });
                        
                        if (response.status === 200) {
                            resolve(response.responseText);
                        } else {
                            const error = new Error(`HTTP ${response.status}`);
                            debugLog('error', `Request failed: ${url}`, { status: response.status, error: error.message });
                            reject(error);
                        }
                        
                        // Process next request in queue
                        if (requestQueue.length > 0) {
                            debugLog('debug', `Processing queued request`);
                            setTimeout(() => requestQueue.shift()(), CONFIG.REQUEST_DELAY);
                        }
                    },
                    onerror: function() {
                        activeRequests--;
                        const error = new Error('Network error');
                        debugLog('error', `Request network error: ${url}`, error.message);
                        reject(error);
                        
                        // Process next request in queue
                        if (requestQueue.length > 0) {
                            setTimeout(() => requestQueue.shift()(), CONFIG.REQUEST_DELAY);
                        }
                    },
                    ontimeout: function() {
                        activeRequests--;
                        const error = new Error('Request timeout');
                        debugLog('error', `Request timeout: ${url}`, error.message);
                        reject(error);
                        
                        // Process next request in queue
                        if (requestQueue.length > 0) {
                            setTimeout(() => requestQueue.shift()(), CONFIG.REQUEST_DELAY);
                        }
                    }
                });
            };

            request();
        });
    }

    // Function to parse vote counts from archived HTML
    function parseVoteCounts(html) {
        debugLog('debug', 'Parsing vote counts from HTML', { htmlLength: html?.length });
        
        try {
            if (!html) {
                debugLog('error', 'No HTML content to parse');
                return { success: false, error: 'No HTML content' };
            }
            
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, 'text/html');
            
            // Comprehensive list of possible vote count selectors for different archive periods
            const voteSelectors = [
                // Modern format (2018+)
                { up: '.thumbs .up .count', down: '.thumbs .down .count' },
                // Alternative modern format
                { up: '.thumbs .up span', down: '.thumbs .down span' },
                // Legacy format (pre-2018)
                { up: '.up .count', down: '.down .count' },
                // Very old format (2010-2015)
                { up: '.thumbs .up', down: '.thumbs .down' },
                // Alternative legacy format
                { up: '.upvote .count', down: '.downvote .count' },
                // Another possible format
                { up: '.vote-up .count', down: '.vote-down .count' },
                // Generic number patterns
                { up: '[class*="up"] [class*="count"]', down: '[class*="down"] [class*="count"]' },
                { up: '[class*="upvote"] [class*="count"]', down: '[class*="downvote"] [class*="count"]' }
            ];
            
            // Try each selector pattern
            for (const selector of voteSelectors) {
                const upvoteElement = doc.querySelector(selector.up);
                const downvoteElement = doc.querySelector(selector.down);
                
                debugLog('debug', `Trying selector pattern:`, { 
                    up: selector.up, 
                    down: selector.down,
                    upFound: !!upvoteElement,
                    downFound: !!downvoteElement
                });
                
                if (upvoteElement && downvoteElement) {
                    let upvotes = upvoteElement.textContent.trim();
                    let downvotes = downvoteElement.textContent.trim();
                    
                    // Clean up the text content (remove extra whitespace, newlines, etc.)
                    upvotes = upvotes.replace(/\s+/g, ' ').trim();
                    downvotes = downvotes.replace(/\s+/g, ' ').trim();
                    
                    debugLog('debug', 'Raw vote count text', { upvotes, downvotes });
                    
                    // Try to extract numbers from the text (handle cases where there might be extra text)
                    const upMatch = upvotes.match(/(\d+)/);
                    const downMatch = downvotes.match(/(\d+)/);
                    
                    if (upMatch && downMatch) {
                        const upvoteCount = parseInt(upMatch[1]);
                        const downvoteCount = parseInt(downMatch[1]);
                        
                        // Validate that we got actual numbers
                        if (!isNaN(upvoteCount) && !isNaN(downvoteCount)) {
                            const result = { 
                                upvotes: upvoteCount, 
                                downvotes: downvoteCount,
                                success: true,
                                selectorUsed: selector
                            };
                            debugLog('info', 'Successfully parsed vote counts', result);
                            return result;
                        }
                    }
                }
            }
            
            // If no selectors worked, log the HTML structure around common vote areas
            debugLog('debug', 'No vote counts found, analyzing HTML structure');
            
            // Look for any elements that might contain vote counts
            const possibleVoteElements = doc.querySelectorAll('[class*="vote"], [class*="thumb"], [class*="up"], [class*="down"]');
            debugLog('debug', 'Possible vote-related elements found', {
                count: possibleVoteElements.length,
                elements: Array.from(possibleVoteElements).slice(0, 5).map(el => ({
                    className: el.className,
                    textContent: el.textContent?.substring(0, 100),
                    tagName: el.tagName
                }))
            });
            
            // Log a sample of the HTML to see the structure
            const bodyContent = doc.body?.innerHTML?.substring(0, 2000);
            debugLog('debug', 'Sample HTML structure', { bodyContent });
            
            return { success: false, error: 'No valid vote counts found with any selector pattern' };
        } catch (error) {
            debugLog('error', 'Error parsing vote counts', error);
            return { success: false, error: error.message };
        }
    }

    // Function to query Wayback Machine for archived versions
    async function getWaybackSnapshots(definitionUrl) {
        debugLog('info', 'Querying Wayback Machine for snapshots', { url: definitionUrl });
        
        try {
            // First, try to get snapshots from the ideal period (2018-2021) with higher priority
            let allSnapshots = [];
            
            // Query for 2021 snapshots (most likely to have good vote data)
            const query2021 = `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(definitionUrl)}&output=json&limit=20&filter=statuscode:200&from=20210101&to=20211231&sort=timestamp&reverse=true`;
            debugLog('debug', 'Querying 2021 snapshots', query2021);
            
            try {
                const response2021 = await makeRequest(query2021);
                if (response2021) {
                    const data2021 = JSON.parse(response2021);
                    if (data2021.length > 1) {
                        const snapshots2021 = data2021.slice(1).map(row => ({
                            timestamp: row[1],
                            url: row[2],
                            status: row[4],
                            year: '2021'
                        })).filter(s => s.status === '200');
                        allSnapshots.push(...snapshots2021);
                        debugLog('info', `Found ${snapshots2021.length} snapshots from 2021`);
                    }
                }
            } catch (error) {
                debugLog('warn', 'Failed to query 2021 snapshots', error.message);
            }
            
            // Query for 2018-2020 snapshots if we don't have enough from 2021
            if (allSnapshots.length < 5) {
                const query2018to2020 = `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(definitionUrl)}&output=json&limit=30&filter=statuscode:200&from=20180101&to=20201231&sort=timestamp&reverse=true`;
                debugLog('debug', 'Querying 2018-2020 snapshots', query2018to2020);
                
                try {
                    const response2018to2020 = await makeRequest(query2018to2020);
                    if (response2018to2020) {
                        const data2018to2020 = JSON.parse(response2018to2020);
                        if (data2018to2020.length > 1) {
                            const snapshots2018to2020 = data2018to2020.slice(1).map(row => ({
                                timestamp: row[1],
                                url: row[2],
                                status: row[4],
                                year: '2018-2020'
                            })).filter(s => s.status === '200');
                            allSnapshots.push(...snapshots2018to2020);
                            debugLog('info', `Found ${snapshots2018to2020.length} snapshots from 2018-2020`);
                        }
                    }
                } catch (error) {
                    debugLog('warn', 'Failed to query 2018-2020 snapshots', error.message);
                }
            }
            
            // If we still don't have enough, fall back to the original broad query
            if (allSnapshots.length < 3) {
                debugLog('info', 'Falling back to broad snapshot query');
                const broadQuery = `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(definitionUrl)}&output=json&limit=50&filter=statuscode:200&to=${CONFIG.PRE_2022_CUTOFF}&sort=timestamp&reverse=true`;
                
                const broadResponse = await makeRequest(broadQuery);
                if (broadResponse) {
                    const broadData = JSON.parse(broadResponse);
                    if (broadData.length > 1) {
                        const broadSnapshots = broadData.slice(1).map(row => ({
                            timestamp: row[1],
                            url: row[2],
                            status: row[4],
                            year: 'broad'
                        })).filter(s => s.status === '200');
                        allSnapshots.push(...broadSnapshots);
                    }
                }
            }
            
            if (allSnapshots.length === 0) {
                debugLog('warn', 'No snapshots found in any query');
                return null;
            }
            
            // Remove duplicates and sort by timestamp (newest first)
            const uniqueSnapshots = allSnapshots.filter((snapshot, index, self) => 
                index === self.findIndex(s => s.timestamp === snapshot.timestamp)
            ).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
            
            debugLog('info', 'All snapshots found', { 
                totalSnapshots: uniqueSnapshots.length,
                newestSnapshot: uniqueSnapshots[0],
                oldestSnapshot: uniqueSnapshots[uniqueSnapshots.length - 1],
                yearBreakdown: uniqueSnapshots.reduce((acc, s) => {
                    acc[s.year] = (acc[s.year] || 0) + 1;
                    return acc;
                }, {})
            });
            
            return uniqueSnapshots;
        } catch (error) {
            debugLog('error', 'Error querying Wayback Machine', error);
            return null;
        }
    }

    // Function to extract vote counts from a specific snapshot
    async function extractVoteCountsFromSnapshot(snapshot, definitionUrl, retryCount = 0) {
        debugLog('info', 'Extracting vote counts from snapshot', { 
            timestamp: snapshot.timestamp, 
            url: definitionUrl,
            retryCount
        });
        
        try {
            const archivedUrl = `https://web.archive.org/web/${snapshot.timestamp}/${definitionUrl}`;
            debugLog('debug', 'Fetching archived page', archivedUrl);
            
            const html = await makeRequest(archivedUrl);
            
            if (!html) {
                debugLog('error', 'Failed to fetch archived page HTML');
                return { success: false, error: 'Failed to fetch archived page' };
            }
            
            debugLog('debug', 'Archived page HTML received', { htmlLength: html.length });
            
            const voteData = parseVoteCounts(html);
            
            if (voteData.success) {
                // Add metadata about the snapshot
                voteData.snapshotDate = new Date(snapshot.timestamp);
                voteData.extractionMethod = snapshot.timestamp < CONFIG.STABLE_EXTRACTION_CUTOFF ? 'stable' : 'rapid';
                debugLog('info', 'Successfully extracted vote data from snapshot', voteData);
                return voteData;
            }
            
            debugLog('warn', 'Failed to extract vote data from snapshot', voteData);
            return voteData;
        } catch (error) {
            debugLog('error', 'Error extracting vote counts from snapshot', error);
            
            // Retry logic for timeouts and network errors
            if (retryCount < 2 && (error.message.includes('timeout') || error.message.includes('Network error'))) {
                debugLog('info', `Retrying snapshot extraction (attempt ${retryCount + 1})`);
                await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds before retry
                return extractVoteCountsFromSnapshot(snapshot, definitionUrl, retryCount + 1);
            }
            
            return { success: false, error: error.message };
        }
    }

    // Function to find the best snapshot for vote extraction
    async function findBestSnapshot(definitionUrl) {
        debugLog('info', 'Finding best snapshot for vote extraction', { url: definitionUrl });
        
        const snapshots = await getWaybackSnapshots(definitionUrl);
        
        if (!snapshots || snapshots.length === 0) {
            debugLog('warn', 'No snapshots available for definition');
            return null;
        }
        
        // Categorize snapshots by period (now snapshots are already sorted newest first)
        const rapidSnapshots = snapshots.filter(s => s.timestamp >= CONFIG.STABLE_EXTRACTION_CUTOFF);
        const stableSnapshots = snapshots.filter(s => s.timestamp < CONFIG.STABLE_EXTRACTION_CUTOFF);
        
        debugLog('info', 'Snapshot categorization', {
            totalSnapshots: snapshots.length,
            rapidCount: rapidSnapshots.length,
            stableCount: stableSnapshots.length,
            newestSnapshot: snapshots[0]?.timestamp,
            oldestSnapshot: snapshots[snapshots.length - 1]?.timestamp,
            rapidFirst: rapidSnapshots[0]?.timestamp,
            stableFirst: stableSnapshots[0]?.timestamp
        });
        
        // Try newer snapshots first (2018-2021) - these are more likely to have correct HTML structure
        debugLog('info', 'Trying newer snapshots first (2018-2021)');
        for (const snapshot of rapidSnapshots.slice(0, 8)) { // Try more newer snapshots
            debugLog('debug', 'Trying newer snapshot', snapshot);
            const voteData = await extractVoteCountsFromSnapshot(snapshot, definitionUrl);
            if (voteData.success) {
                debugLog('info', 'Success with newer snapshot', snapshot);
                return voteData;
            }
        }
        
        // Fall back to older snapshots (pre-2018) if newer ones don't work
        debugLog('info', 'Falling back to older snapshots (pre-2018)');
        for (const snapshot of stableSnapshots.slice(0, 5)) {
            debugLog('debug', 'Trying older snapshot', snapshot);
            const voteData = await extractVoteCountsFromSnapshot(snapshot, definitionUrl);
            if (voteData.success) {
                debugLog('info', 'Success with older snapshot', snapshot);
                return voteData;
            }
        }
        
        debugLog('warn', 'No successful vote extraction from any snapshot');
        return null;
    }

    // Function to update the UI with historical vote counts
    function updateVoteCounts(defid, voteData) {
        debugLog('debug', 'Updating vote counts in UI', { defid, voteData });
        
        const definitionElement = document.querySelector(`.definition[data-defid="${defid}"]`);
        if (!definitionElement) {
            debugLog('error', 'Definition element not found', { defid });
            return;
        }
        
        // Look for the voting area - try multiple selectors
        let voteContainer = definitionElement.querySelector('.flex.justify-between');
        if (!voteContainer) {
            // Fallback to the inner container
            voteContainer = definitionElement.querySelector('.flex.items-center');
        }
        
        if (!voteContainer) {
            debugLog('error', 'Vote container not found', { defid });
            return;
        }
        
        // Look for buttons with multiple strategies
        let upvoteButton = voteContainer.querySelector('button[aria-label^="Vote up"]');
        let downvoteButton = voteContainer.querySelector('button[aria-label^="Vote down"]');
        
        // Fallback to data-x-bind attributes
        if (!upvoteButton) {
            upvoteButton = voteContainer.querySelector('button[data-x-bind="thumbUp"]');
        }
        if (!downvoteButton) {
            downvoteButton = voteContainer.querySelector('button[data-x-bind="thumbDown"]');
        }
        
        if (!upvoteButton || !downvoteButton) {
            debugLog('error', 'Vote buttons not found', { 
                defid, 
                hasUpvote: !!upvoteButton, 
                hasDownvote: !!downvoteButton,
                containerHTML: voteContainer.outerHTML
            });
            return;
        }
        
        // Remove existing vote count displays
        const existingCounts = voteContainer.querySelectorAll('.historical-vote-count');
        existingCounts.forEach(el => el.remove());
        
        debugLog('debug', 'Found voting elements', {
            defid,
            voteContainerClass: voteContainer.className,
            upvoteButton: upvoteButton?.outerHTML?.substring(0, 100),
            downvoteButton: downvoteButton?.outerHTML?.substring(0, 100)
        });
        
        if (voteData && voteData.success) {
            // Create upvote count display
            const upvoteCount = document.createElement('span');
            upvoteCount.className = 'historical-vote-count ml-2 text-sm font-medium text-gray-600 dark:text-gray-400';
            upvoteCount.textContent = `(${voteData.upvotes})`;
            upvoteButton.appendChild(upvoteCount);
            
            // Create downvote count display
            const downvoteCount = document.createElement('span');
            downvoteCount.className = 'historical-vote-count ml-2 text-sm font-medium text-gray-600 dark:text-gray-400';
            downvoteCount.textContent = `(${voteData.downvotes})`;
            downvoteButton.appendChild(downvoteCount);
            
            // Add data source indicator
            const sourceIndicator = document.createElement('div');
            sourceIndicator.className = 'text-xs text-gray-500 dark:text-gray-600 mt-1';
            const method = voteData.extractionMethod === 'stable' ? 'stable' : 'rapid';
            const date = voteData.snapshotDate.toLocaleDateString();
            sourceIndicator.textContent = `Historical data from ${date} (${method} extraction)`;
            voteContainer.appendChild(sourceIndicator);
            
            debugLog('info', 'Successfully updated UI with vote counts', { defid, voteData });
        } else {
            // Show "No historical data available" for post-2022 definitions
            const noDataIndicator = document.createElement('div');
            noDataIndicator.className = 'text-xs text-gray-500 dark:text-gray-600 mt-1';
            noDataIndicator.textContent = 'No historical vote data available';
            voteContainer.appendChild(noDataIndicator);
            
            debugLog('info', 'Updated UI with no data indicator', { defid, error: voteData?.error });
        }
    }

    // Function to process a single definition
    async function processDefinition(definition) {
        const defid = definition.getAttribute('data-defid');
        const word = definition.getAttribute('data-word');
        
        debugLog('info', 'Processing definition', { defid, word });
        
        if (!defid || !word) {
            debugLog('warn', 'Missing definition data', { defid, word });
            return;
        }
        
        // Check cache first
        const cacheKey = `ud_votes_${defid}`;
        const cachedData = cache.get(cacheKey);
        
        if (cachedData) {
            debugLog('info', 'Using cached data', { defid, cachedData });
            updateVoteCounts(defid, cachedData);
            return;
        }
        
        // Show loading state
        updateVoteCounts(defid, { success: false, loading: true });
        
        try {
            // Use HTTP for Wayback Machine queries (they work better with HTTP)
            const definitionUrl = `http://www.urbandictionary.com/define.php?term=${encodeURIComponent(word)}&defid=${defid}`;
            debugLog('info', 'Fetching vote data for definition', { defid, word, url: definitionUrl });
            
            const voteData = await findBestSnapshot(definitionUrl);
            
            // Cache the result
            cache.set(cacheKey, voteData);
            
            // Update the UI
            updateVoteCounts(defid, voteData);
            
        } catch (error) {
            debugLog('error', `Error processing definition ${defid}`, error);
            updateVoteCounts(defid, { success: false, error: error.message });
        }
    }

    // Function to process all definitions on the page
    async function processAllDefinitions() {
        const definitions = document.querySelectorAll('.definition');
        
        debugLog('info', 'Processing all definitions', { count: definitions.length });
        
        if (definitions.length === 0) {
            debugLog('warn', 'No definitions found on page');
            return;
        }
        
        // Process definitions sequentially to avoid overwhelming the API
        for (let i = 0; i < definitions.length; i++) {
            debugLog('debug', `Processing definition ${i + 1}/${definitions.length}`);
            await processDefinition(definitions[i]);
            
            // Add delay between requests
            if (i < definitions.length - 1) {
                debugLog('debug', `Waiting ${CONFIG.REQUEST_DELAY}ms before next request`);
                await new Promise(resolve => setTimeout(resolve, CONFIG.REQUEST_DELAY));
            }
        }
        
        debugLog('info', 'Finished processing all definitions');
    }

    // Function to handle dynamic content loading
    function observePageChanges() {
        debugLog('info', 'Setting up page change observer');
        
        const observer = new MutationObserver((mutations) => {
            let shouldProcess = false;
            
            mutations.forEach((mutation) => {
                if (mutation.type === 'childList') {
                    mutation.addedNodes.forEach((node) => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            if (node.classList && node.classList.contains('definition')) {
                                shouldProcess = true;
                                debugLog('debug', 'New definition element added');
                            } else if (node.querySelector && node.querySelector('.definition')) {
                                shouldProcess = true;
                                debugLog('debug', 'New definition container added');
                            }
                        }
                    });
                }
            });
            
            if (shouldProcess) {
                debugLog('info', 'Page changes detected, processing new definitions');
                // Wait a bit for the DOM to settle
                setTimeout(processAllDefinitions, 1000);
            }
        });
        
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
        
        debugLog('info', 'Page change observer active');
    }

    // Function to verify core functionality
    function verifyCoreFunctionality() {
        debugLog('info', 'Verifying core functionality');
        
        // Check if we're on Urban Dictionary
        const isUrbanDictionary = window.location.hostname.includes('urbandictionary.com');
        debugLog('info', 'Urban Dictionary detection', { isUrbanDictionary, hostname: window.location.hostname });
        
        // Check if definitions exist
        const definitions = document.querySelectorAll('.definition');
        debugLog('info', 'Definition elements found', { count: definitions.length });
        
        // Check if voting containers exist
        if (definitions.length > 0) {
            const firstDef = definitions[0];
            
            // Try multiple selectors for the voting area
            let voteContainer = firstDef.querySelector('.flex.justify-between');
            if (!voteContainer) {
                voteContainer = firstDef.querySelector('.flex.items-center');
            }
            
            let upvoteButton = voteContainer?.querySelector('button[aria-label^="Vote up"]');
            let downvoteButton = voteContainer?.querySelector('button[aria-label^="Vote down"]');
            
            // Fallback to data-x-bind attributes
            if (!upvoteButton) {
                upvoteButton = voteContainer?.querySelector('button[data-x-bind="thumbUp"]');
            }
            if (!downvoteButton) {
                downvoteButton = voteContainer?.querySelector('button[data-x-bind="thumbDown"]');
            }
            
            debugLog('info', 'Voting UI elements', {
                hasVoteContainer: !!voteContainer,
                hasUpvoteButton: !!upvoteButton,
                hasDownvoteButton: !!downvoteButton,
                upvoteAriaLabel: upvoteButton?.getAttribute('aria-label'),
                downvoteAriaLabel: downvoteButton?.getAttribute('aria-label'),
                upvoteDataBind: upvoteButton?.getAttribute('data-x-bind'),
                downvoteDataBind: downvoteButton?.getAttribute('data-x-bind'),
                containerClass: voteContainer?.className
            });
        }
        
        // Check GM functions availability
        const gmFunctions = {
            GM_xmlhttpRequest: typeof GM_xmlhttpRequest !== 'undefined',
            GM_setValue: typeof GM_setValue !== 'undefined',
            GM_getValue: typeof GM_getValue !== 'undefined'
        };
        debugLog('info', 'GM functions availability', gmFunctions);
        
        // Check if we can make a test request
        if (gmFunctions.GM_xmlhttpRequest) {
            debugLog('info', 'Testing GM_xmlhttpRequest functionality');
            // We'll test this in the actual processing
        }
    }

    // Main initialization function
    function init() {
        debugLog('info', 'Urban Dictionary Vote Restoration script initializing');
        
        // Verify core functionality first
        verifyCoreFunctionality();
        
        // Process existing definitions
        processAllDefinitions();
        
        // Set up observer for dynamic content
        observePageChanges();
        
        // Add some basic styling for the vote counts
        const style = document.createElement('style');
        style.textContent = `
            .historical-vote-count {
                transition: opacity 0.3s ease;
            }
            .historical-vote-count:hover {
                opacity: 0.8;
            }
        `;
        document.head.appendChild(style);
        
        debugLog('info', 'Script initialization complete');
    }

    // Wait for page to be ready
    if (document.readyState === 'loading') {
        debugLog('debug', 'Document still loading, waiting for DOMContentLoaded');
        document.addEventListener('DOMContentLoaded', init);
    } else {
        debugLog('debug', 'Document already loaded, initializing immediately');
        init();
    }
})();
