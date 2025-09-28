# Urban Dictionary Vote Restoration

A userscript that restores historical vote counts on Urban Dictionary by fetching data from the Wayback Machine.

## What It Does

Urban Dictionary removed vote count displays in 2022, but this userscript brings them back by:
- Detecting Urban Dictionary definition pages
- Querying the Wayback Machine for historical snapshots
- Extracting vote counts from archived versions
- Displaying the historical data next to existing voting buttons

## Features

- **Historical Vote Counts**: Shows real upvote/downvote numbers from before 2022
- **Smart Extraction**: Uses different methods for pre-2018 (stable) vs 2018-2021 (rapid) archives
- **Caching**: Stores results for 24 hours to reduce API calls
- **Rate Limiting**: Respects Wayback Machine's API limits
- **Dynamic Content**: Works with Urban Dictionary's dynamic page loading
- **Error Handling**: Gracefully handles unavailable data and API failures

## Installation

### Prerequisites
1. Install a userscript manager:
   - **Tampermonkey** (recommended): [Chrome](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) | [Firefox](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/)
   - **Greasemonkey**: [Firefox](https://addons.mozilla.org/en-US/firefox/addon/greasemonkey/)

### Install the Script
1. Click the raw file link: [urban_dictionary_vote_restore.user.js](urban_dictionary_vote_restore.user.js)
2. Your userscript manager should automatically detect and offer to install it
3. Click "Install" to add the script

## How It Works

### 1. Page Detection
- Automatically activates on Urban Dictionary definition pages
- Works with single definitions, browse pages, and random pages
- Detects dynamic content loading

### 2. Historical Data Retrieval
- Queries Wayback Machine's CDX API for snapshots before 2022
- Prioritizes pre-2018 archives for stable data extraction
- Falls back to rapid extraction for 2018-2021 archives

### 3. Vote Count Extraction
- Parses archived HTML to find vote counts in the format: `.thumbs .up .count` and `.thumbs .down .count`
- Handles different archive formats and extraction challenges
- Validates extracted data for accuracy

### 4. UI Integration
- Inserts historical vote counts next to existing voting buttons
- Maintains Urban Dictionary's visual design
- Shows data source information and extraction method

## Technical Details

### Configuration
- **Cache TTL**: 24 hours
- **Max Concurrent Requests**: 3
- **Request Delay**: 500ms between requests
- **Timeout**: 10 seconds per request
- **Pre-2022 Cutoff**: January 1, 2022
- **Stable Extraction Cutoff**: January 1, 2018

### API Endpoints
- **Wayback Machine CDX**: `https://web.archive.org/cdx/search/cdx`
- **Archived Pages**: `https://web.archive.org/web/{timestamp}/{url}`

### Browser Compatibility
- Chrome (with Tampermonkey)
- Firefox (with Tampermonkey/Greasemonkey)
- Edge (with Tampermonkey)
- Safari (with userscript manager)

## Usage

1. Install the userscript
2. Navigate to any Urban Dictionary definition page
3. The script automatically runs and displays historical vote counts
4. Vote counts appear next to the upvote/downvote buttons
5. Data source information is shown below the voting area

## What You'll See

- **Historical Vote Counts**: Numbers like "(42)" and "(7)" next to voting buttons
- **Data Source**: Information about when the data was archived and extraction method
- **No Data Available**: Message for definitions created after 2022

## Troubleshooting

### No Vote Counts Appearing
- Check browser console for error messages
- Ensure the userscript is enabled
- Try refreshing the page
- Check if the definition was created after 2022

### Performance Issues
- The script processes definitions sequentially to respect rate limits
- First load may take a few seconds
- Subsequent visits use cached data

### Browser Compatibility
- Ensure you have the latest version of your userscript manager
- Check that the script has necessary permissions (GM_xmlhttpRequest, GM_setValue, GM_getValue)

## Privacy & Data

- **No Data Collection**: The script doesn't collect or transmit any personal data
- **Client-Side Processing**: All data processing happens in your browser
- **Wayback Machine Only**: Only communicates with the Wayback Machine API
- **Local Storage**: Caches results locally for 24 hours

## Limitations

- **Historical Data Only**: Only works for definitions created before 2022
- **Archive Availability**: Depends on Wayback Machine having archived the specific pages
- **Extraction Success**: Success rates vary based on archive quality and format
- **Rate Limiting**: Respects API limits, so processing may take time on pages with many definitions

## Contributing

Feel free to submit issues, feature requests, or pull requests. The script is designed to be maintainable and extensible.

## License

This project is open source and available under the MIT License.

## Support

If you encounter issues:
1. Check the browser console for error messages
2. Verify the userscript is properly installed and enabled
3. Try on different Urban Dictionary pages
4. Report issues with specific URLs and error details
