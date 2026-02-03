/**
 * Utility function to load bands data from a JSON file
 * @param {string} filePath - Path to the JSON file
 * @returns {Promise<Object>} Promise that resolves to the bands data object
 * 
 * Expected JSON format:
 * {
 *   "Country Name": [
 *     { "name": "Band Name", ...other properties... },
 *     ...
 *   ],
 *   ...
 * }
 * 
 * Or simpler format:
 * {
 *   "Country Name": ["Band 1", "Band 2", ...],
 *   ...
 * }
 */
export async function loadBandsDataFromFile(filePath) {
  try {
    const response = await fetch(filePath);
    if (!response.ok) {
      throw new Error(`Failed to load bands data: ${response.statusText}`);
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error loading bands data:', error);
    throw error;
  }
}

/**
 * Load bands data and set it in the Map component
 * @param {string} filePath - Path to the JSON file
 */
export async function loadBandsDataToMap(filePath) {
  try {
    const data = await loadBandsDataFromFile(filePath);
    if (window.loadBandsData) {
      window.loadBandsData(data);
      console.log('Bands data loaded successfully');
      return data;
    } else {
      console.warn('Map component not ready yet. Please call this function after the map has loaded.');
      return null;
    }
  } catch (error) {
    console.error('Failed to load bands data to map:', error);
    return null;
  }
}

