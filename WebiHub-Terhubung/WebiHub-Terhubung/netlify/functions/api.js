
exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };

  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers,
      body: ""
    };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({
        ok: false,
        error: "Method not allowed"
      })
    };
  }

  try {
    const response = await fetch(
      process.env.APPS_SCRIPT_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8"
        },
        body: event.body,
        redirect: "follow"
      }
    );

 const result = await response.text();
const contentType = response.headers.get("content-type") || "";

if (!contentType.includes("json")) {
  return {
    statusCode: 502,
    headers,
    body: JSON.stringify({
      ok: false,
      error: "Google Apps Script tidak mengembalikan JSON.",
      upstreamStatus: response.status,
      contentType: contentType,
      finalUrl: response.url,
      preview: result.substring(0, 500)
    })
  };
}

return {
  statusCode: 200,
  headers,
  body: result
};
  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        ok: false,
        error: error.message
      })
    };
  }
};
