const axios = require("axios");

async function pingWebsite(url) {
  const start = Date.now();

  try {
    const response = await axios.get(url, {
      timeout: 30000 // 30 seconds timeout
    });
    const timeTaken = Date.now() - start;

    return {
      statusCode: response.status,
      timeTaken,
      response: response.data,
      error: null
    };
  } catch (err) {
    const timeTaken = Date.now() - start;

    return {
      statusCode: err.response?.status || 500,
      timeTaken,
      response: err.response?.data || null,
      error: err.message
    };
  }
}

async function pingApi(url, method = "GET", headers = {}, requestBody = {}) {
  const start = Date.now();

  try {
    const response = await axios({
      method: method,
      url: url,
      headers: headers,
      data: requestBody,
      timeout: 30000 // 30 seconds timeout
    });

    const timeTaken = Date.now() - start;

    return {
      statusCode: response.status,
      timeTaken,
      response: response.data,
      error: null
    };
  } catch (err) {
    const timeTaken = Date.now() - start;

    return {
      statusCode: err.response?.status || 500,
      timeTaken,
      response: err.response?.data || null,
      error: err.message
    };
  }
}

module.exports = { pingWebsite, pingApi };
