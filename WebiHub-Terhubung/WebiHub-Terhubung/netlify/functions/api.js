
exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };

  // Menangani preflight request
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers,
      body: ""
    };
  }

  // Hanya menerima POST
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
    // Memastikan URL Apps Script tersedia
    const appsScriptUrl = process.env.APPS_SCRIPT_URL;

    if (!appsScriptUrl) {
      throw new Error("APPS_SCRIPT_URL belum diatur di Netlify.");
    }

    // Mengirim permintaan ke Google Apps Script
    const response = await fetch(appsScriptUrl, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: event.body,
      redirect: "follow"
    });

    // Membaca respons dari Google Apps Script
    const result = await response.text();
    const contentType =
      response.headers.get("content-type") || "";

    // Memeriksa apakah respons berupa JSON
    if (!contentType.includes("json")) {
      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({
          ok: false,
          error:
            "Google Apps Script tidak mengembalikan JSON. " +
            "Status: " + response.status +
            " | Content-Type: " + contentType +
            " | URL: " + response.url +
            " | Preview: " + result.substring(0, 500)
        })
      };
    }

    // Mengembalikan JSON ke website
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
        error: error.message || "Terjadi kesalahan pada server."
      })
    };
  }
};
