# Urban Dictionary Vote Restoration V2 - Implementation Plan

## Overview

This document outlines the proposed implementation strategies for Urban Dictionary Vote Restoration V2, designed to maximize vote data coverage and reliability compared to the current per-definition approach.

## Current V1 Limitations

- **Limited snapshot availability**: Individual definition URLs (`define.php?term=word&defid=12345`) have fewer archived snapshots than term pages
- **Low success rate**: Many definitions fail to find historical vote data due to sparse individual archives
- **Sequential processing**: Each definition requires separate API calls and processing

## Proposed V2 Strategies

### 1. Term-Page Sweep with Pagination + DefID Mapping (Primary Strategy)

#### Concept
Instead of fetching individual definition archives, sweep archived term pages to build a comprehensive defid→vote_counts mapping.

#### Implementation
- **Target URLs**: `define.php?term=WORD&page=N` (pages 1-3 initially, expand if needed)
- **Snapshot Selection**: 
  - Start with newest 2021 snapshots
  - Fall back to 2020 → 2019 → 2018 if coverage < 80%
- **Processing**:
  1. Query CDX API for term page snapshots (reverse chronological)
  2. Fetch archived HTML using `id_` URLs (raw bytes, faster, no toolbar/scripts)
  3. Parse all `.definition` blocks on each archived page
  4. Extract `defid` and vote counts, build defid→{up, down, timestamp} map
  5. Inject counts on live page by exact defid match

#### Benefits
- **Higher coverage**: One archived page yields vote counts for 7+ definitions
- **Fewer API calls**: 2-3 page fetches vs 7+ individual definition fetches
- **Better success rate**: Term pages archived more frequently than individual definitions

### 2. Historical Sorting Algorithm

#### Problem
Urban Dictionary appears to have lost its original sorting algorithm, resulting in scrambled definition order.

#### Solution
Implement client-side sorting based on historical vote data with multiple ranking algorithms.

#### Ranking Algorithms
1. **Wilson Lower Bound** (default): Confidence-weighted popularity score
   ```
   p = up/total, n = total, z = 1.96
   score = (p + z²/(2n) - z*sqrt(p(1-p)/n + z²/(4n²))) / (1 + z²/n)
   ```
2. **Net Score**: up - down (classic UD sorting)
3. **Ratio Score**: (up + 1) / (total + 2) (Laplace smoothing)
4. **Controversial**: min(up, down) normalized by total
5. **Composite**: 0.7*wilson + 0.3*log1p(total)

#### UI Implementation
- Add "Historical Sort" toggle with mode selector
- Option A: Overlay rank badges, allow DOM reordering toggle
- Option B: Separate "Archived View" tab with reconstructed list

### 3. Archived View Mode (Optional Fallback)

#### Concept
When current page definitions don't align with archived snapshots, provide a complete archived view.

#### Implementation
- **Toggle-based**: Switch between live view and archived view
- **DOM Reconstruction**: Build new nodes with current UD classes (avoid raw archived DOM)
- **Clear labeling**: "Archived list from [DATE] – read-only"
- **Disable interactions**: Remove vote/flag functionality in archived view

#### Benefits
- **Guaranteed coverage**: Every definition in archived snapshot shows vote counts
- **Consistent experience**: Maintains current UD styling and behavior
- **Transparent**: Clear indication of archived vs live content

### 4. Snapshot Selection Heuristics

#### Target Periods
- **Primary**: 2021 (most likely to have good vote data)
- **Secondary**: 2020, 2019, 2018 (backfill for missing definitions)

#### Quality Filters
- Status 200, mimetype text/html
- Larger content length (filter stub captures)
- Prefer 2-3 snapshots around target date for consensus

#### Fallback Strategy
1. Try newest 2021 snapshot (pages 1-3)
2. If coverage < 80%, try nearby 2021 timestamps
3. Backfill with 2020 → 2019 → 2018 for missing defids
4. Stop when coverage threshold met or request budget exhausted

### 5. Multi-Snapshot Data Aggregation

#### When Multiple Samples Exist
- **Prefer newest**: Use latest pre-2022 sample per defid
- **Consensus approach**: Use median values if multiple nearby snapshots
- **Outlier detection**: Discard samples with extreme z-scores
- **Quality indicators**: Flag "older data" or "inconsistent archive" in UI

### 6. Performance Optimizations

#### Caching Strategy
- **Per-term-page**: `term|page|timestamp → [{defid, up, down}]`
- **Per-term consolidated**: `term → defid→{up, down, timestamp}`
- **Per-defid final**: Cache final decision for 24h TTL

#### Rate Limiting
- **Concurrency**: Max 2 concurrent requests
- **Spacing**: 1 second between requests
- **Timeout**: 30 seconds per request
- **Retries**: 2 attempts on timeout/network errors

#### Background Processing
- **Progressive loading**: Inject available results immediately
- **Background completion**: Continue fetching for remaining definitions
- **Early stopping**: Stop when coverage threshold reached

### 7. URL Fetching Strategy

#### Use `id_` URLs
- Format: `https://web.archive.org/web/TIMESTAMPid_/URL`
- Benefits: Raw bytes, faster loading, avoids toolbar/scripts
- Prevents: JavaScript contamination, frame splitting, MIME issues

#### CDX Query Optimization
- **Reverse chronological**: `&sort=timestamp&reverse=true`
- **Field limiting**: `&fl=timestamp,original,statuscode,length`
- **Status filtering**: `&filter=statuscode:200`

## Implementation Priority

### Phase 1: Core Term-Page Sweep
1. Implement CDX querying for term pages
2. Add HTML parsing for archived definition blocks
3. Build defid→vote_counts mapping system
4. Integrate with existing UI injection

### Phase 2: Historical Sorting
1. Implement Wilson lower bound scoring
2. Add sorting algorithm selector
3. Create DOM reordering functionality
4. Add rank badges and indicators

### Phase 3: Archived View Mode
1. Implement view toggle functionality
2. Add DOM reconstruction system
3. Create archived view UI
4. Integrate with sorting algorithms

### Phase 4: Optimization & Polish
1. Implement comprehensive caching
2. Add background processing
3. Optimize rate limiting
4. Add progress indicators and error handling

## Expected Outcomes

### Coverage Improvements
- **V1**: ~30-50% success rate per page
- **V2**: Target 80-95% success rate per page

### Performance Improvements
- **Fewer API calls**: 2-3 term page fetches vs 7+ individual fetches
- **Faster results**: Parallel processing and caching
- **Better reliability**: Multiple fallback strategies

### User Experience
- **Consistent ordering**: Historical sorting algorithms
- **Complete data**: Archived view for 100% coverage
- **Transparency**: Clear indicators of data source and age
- **Flexibility**: Multiple viewing and sorting modes

## Technical Considerations

### Error Handling
- Graceful degradation when archives unavailable
- Clear error messaging for failed operations
- Fallback to V1 individual definition method when needed

### Browser Compatibility
- Maintain compatibility with existing userscript managers
- Use standard DOM APIs and parsing methods
- Test across major browsers (Chrome, Firefox, Edge)

### Privacy & Security
- Client-side only processing
- No data transmission to third parties
- HTTPS-only requests to Wayback Machine
- No persistent storage of sensitive data

## Migration Strategy

### V1 to V2 Transition
- Maintain V1 as fallback for individual definitions
- Implement V2 as primary strategy with graceful fallback
- Preserve existing cache format and user preferences
- Add V2-specific debug logging and monitoring

### User Communication
- Clear changelog documenting improvements
- Debug panel showing which strategy succeeded
- Performance metrics (coverage %, load time)
- Option to disable V2 and use V1 only if needed
