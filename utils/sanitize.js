const sanitizeHtml = require("sanitize-html");

function sanitizeText(text) {
    return sanitizeHtml(text, {
        allowedTags: [],       // strips all HTML tags like <script> or <img>
        allowedAttributes: {}, // strips all attributes like onerror or onclick
    });
}

module.exports = { sanitizeText };