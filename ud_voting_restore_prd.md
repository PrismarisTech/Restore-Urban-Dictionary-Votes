# Urban Dictionary Vote Count Restoration - Product Requirements Document

## Executive Summary

Urban Dictionary has recently removed the display of vote counts (likes/dislikes) from their platform while maintaining the voting UI elements. This PRD outlines the development of a browser userscript that restores historical voting data by leveraging the Wayback Machine API, providing users with meaningful engagement metrics while respecting Urban Dictionary's existing interface.

## Problem Statement

### Current Issues
- Urban Dictionary displays blank voting buttons with no vote counts despite maintaining functional voting UI
- Users cannot gauge community sentiment about definitions
- Historical engagement data that previously guided content quality assessment is now invisible
- Community-driven quality control mechanism has been effectively disabled

### Wayback Machine Data Challenges
Recent investigation reveals technical challenges but also opportunities for historical vote data recovery:
- **Architecture Evolution**: Urban Dictionary migrated from server-rendered vote counts to client-rendered live data between mid-2018 and 2022
- **Script Interference**: Archived pages from 2018-2021 initially show historical vote data but get overwritten within seconds by archived client-side scripts that make API calls to Urban Dictionary's live voting endpoints
- **API Dependency**: The contamination occurs because archived JavaScript makes real-time requests to UD's current API, replacing archived vote counts with live data
- **API Deprecation Evidence**: Post-2022 archived definitions return null/blank votes, indicating Urban Dictionary's API no longer serves vote data at all
- **Data Window**: Historical vote data exists in archives but requires extraction before API contamination occurs
- **Recovery Opportunity**: Pre-2018 archives contain stable server-rendered counts, while 2018-2021 archives contain recoverable data if extracted before script execution
- **Coverage Gap**: Definitions created after 2022 have no recoverable data due to complete API vote data removal

### User Impact
- **Content Consumers**: Cannot identify high-quality or controversial definitions
- **Content Creators**: No feedback mechanism for definition quality  
- **Community**: Loss of democratic content curation system
- **Historical Definitions**: Vote data recoverable for definitions created before 2022, with varying extraction complexity based on API contamination patterns
- **Recent Content**: Definitions from 2022 onwards permanently lack voting history due to complete API vote data removal

## Solution Overview

Develop a browser userscript that:
1. Detects Urban Dictionary definition pages
2. Extracts definition URLs and creation dates
3. Queries Wayback Machine for historical snapshots with strategic date targeting
4. Rapidly parses vote counts from archived HTML before client-side API contamination occurs
5. Optionally blocks or intercepts archived API calls to prevent vote data overwriting
6. Injects vote data into existing UI elements seamlessly
7. Handles different extraction strategies for pre-2018 vs 2018-2021 archives

## Product Requirements

### Functional Requirements

#### Core Features
- **F1**: Automatically detect Urban Dictionary definition pages
- **F2**: Extract definition IDs, URLs, and creation dates for historical lookup
- **F3**: Query Wayback Machine API with date-aware strategy (pre-2018 for stable data, 2018-2021 for rapid extraction)
- **F4**: Parse historical HTML using different methods based on archive period and API contamination risk
- **F5**: Inject historical vote counts into existing blank voting UI elements
- **F6**: Maintain visual consistency with Urban Dictionary's design
- **F7**: Cache results to minimize API calls and improve performance
- **F8**: Display data vintage indicators and extraction method used
- **F9**: Optional API call interception to prevent vote data contamination during Wayback Machine browsing

#### User Experience
- **UX1**: Seamless integration - no visible changes to page layout
- **UX2**: Loading indicators during data fetching
- **UX3**: Clear messaging when historical data unavailable (post-2022 definitions)
- **UX4**: Timestamp showing when vote data was retrieved and its archive date
- **UX5**: User preferences for enabling/disabling the feature
- **UX6**: Visual indicators distinguishing between stable pre-2018 data and extracted 2018-2021 data

#### Technical Features
- **T1**: Support for major browsers (Chrome, Firefox, Safari, Edge)
- **T2**: Tampermonkey/Greasemonkey compatibility
- **T3**: Asynchronous data loading to prevent page blocking
- **T4**: Error handling for API failures
- **T5**: Rate limiting to respect Wayback Machine API limits

### Non-Functional Requirements

#### Performance
- **P1**: Page load impact < 200ms additional load time
- **P2**: Memory usage < 10MB per tab
- **P3**: Cache historical data for 24 hours to reduce API calls
- **P4**: Maximum 5 concurrent API requests

#### Reliability
- **R1**: Graceful degradation when Wayback Machine is unavailable
- **R2**: 95% success rate for pages with available historical data
- **R3**: No interference with Urban Dictionary's core functionality

#### Security & Privacy
- **S1**: No data collection or transmission to third parties
- **S2**: All data processing occurs client-side
- **S3**: HTTPS-only API requests to Wayback Machine
- **S4**: No persistent storage of sensitive data

## Technical Architecture

### Data Flow
```
Page Load → Definition Detection → URL Extraction → 
Wayback Machine Query → HTML Parsing → Vote Count Extraction → 
UI Injection → Cache Storage
```

### Key Components

#### 1. Page Detection Module
- Monitor DOM changes for Urban Dictionary definition pages
- Extract definition URLs and unique identifiers
- Handle both single definition and browse/random pages

#### 2. Historical Data Fetcher
- Interface with Wayback Machine API
- Implement dual-strategy querying: stable extraction for pre-2018, rapid extraction for 2018-2021 
- Handle API rate limits and errors from both Wayback Machine and potential UD API contamination
- Implement exponential backoff for failed requests
- Skip queries for definitions known to be post-2022 based on URL patterns or metadata
- Monitor for API call patterns that indicate contamination attempts

#### 3. Data Parser
- Extract vote counts using period-appropriate parsing methods
- Handle pre-2018 server-rendered HTML (stable extraction)
- Rapid extraction from 2018-2021 archives before client-side script execution
- Validate extracted data for accuracy and detect successful vs contaminated extractions
- Implement fallback strategies when rapid extraction fails

#### 4. UI Injector
- Locate existing blank vote count areas
- Insert historical vote counts into empty display areas
- Maintain existing CSS classes and styling
- Add indicators for data source period and extraction confidence
- Display "No historical data available" for post-2022 definitions

#### 5. Cache Manager
- Store results in browser's local storage
- Implement TTL (Time To Live) for cached data
- Manage storage quota and cleanup

### API Integration

#### Wayback Machine API
- **Endpoint**: `https://web.archive.org/cdx/search/cdx`
- **Parameters**: 
  - `url`: Target Urban Dictionary definition URL
  - `output`: json
  - `limit`: 10 (to find best snapshots)
  - `filter`: statuscode:200

## Implementation Plan

### Phase 1: Core Development (Week 1-2)
- Set up userscript framework
- Implement page detection
- Basic Wayback Machine API integration
- Simple vote count extraction and injection

### Phase 2: Enhancement (Week 3-4)
- Add caching mechanism
- Implement error handling and fallbacks
- UI improvements and loading states
- Cross-browser compatibility testing

### Phase 3: Polish & Distribution (Week 5-6)
- Performance optimization
- User preferences and settings
- Documentation and installation guide
- Community feedback integration

## Success Metrics

### Primary KPIs
- **Adoption Rate**: Target 1000+ active users within first month
- **Success Rate**: 85%+ of pre-2022 definitions show historical vote counts
- **Extraction Efficiency**: 70%+ success rate for rapid 2018-2021 data extraction
- **Performance**: <300ms average injection time (accounting for rapid extraction complexity)
- **User Satisfaction**: 4.5+ star rating on userscript platforms

### Secondary Metrics
- API success rate and response times
- Cache hit ratio (target: 70%+)
- Browser compatibility across major browsers
- Community feedback sentiment

## Risk Assessment

### Technical Risks
- **Rapid Extraction Complexity**: 2018-2021 archives require timing-sensitive extraction before script contamination
- **Wayback Machine availability**: Mitigate with graceful fallbacks
- **Archive Script Execution**: Risk of client-side scripts running during our extraction attempts
- **Browser API changes**: Version compatibility matrix
- **Rate limiting**: Implement intelligent caching and request batching
- **Extraction Success Variance**: Success rates may vary between different archive periods


## Distribution & Installation

### Platforms
- **Primary**: Tampermonkey/Greasemonkey userscript repositories
- **Secondary**: GitHub with direct installation instructions
- **Community**: Reddit communities, Urban Dictionary forums

### Installation Process
1. Install userscript manager (Tampermonkey recommended)
2. Install script from repository or direct link
3. Navigate to Urban Dictionary - automatic activation
4. Optional: Configure preferences via script menu

## Maintenance & Updates

### Regular Maintenance
- Monthly checks for Urban Dictionary layout changes
- Quarterly performance reviews and optimizations
- Wayback Machine API monitoring for changes
- User feedback review and implementation

### Update Strategy
- Semantic versioning (Major.Minor.Patch)
- Automated update delivery through userscript managers
- Backward compatibility for at least 2 major versions
- Beta testing channel for major updates

## Support & Documentation

### User Documentation
- Installation guide with screenshots
- Troubleshooting common issues
- FAQ covering functionality and limitations
- Privacy policy and data usage transparency

### Developer Documentation
- Code architecture overview
- API integration details
- Testing procedures
- Contribution guidelines

## Conclusion

This userscript solution addresses the community need for restored voting functionality on Urban Dictionary while working within the technical constraints of archived data extraction. By implementing a dual-strategy approach—stable extraction from pre-2018 archives and rapid extraction from 2018-2021 archives before client-side contamination—the solution can recover vote data for the majority of Urban Dictionary's historical content.

The solution balances functionality, performance, and user privacy while providing transparent communication about data extraction methods and reliability. This approach preserves access to historical community engagement data across Urban Dictionary's evolution, focusing on the substantial corpus of pre-2022 content while clearly communicating the technical challenges involved.