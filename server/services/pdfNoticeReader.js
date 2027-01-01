const axios = require("axios");
const pdfParse = require("pdf-parse");

// Only official BIET-hosted documents are eligible for automatic reading.
const OFFICIAL_HOSTS = new Set(["bietjhs.ac.in", "www.bietjhs.ac.in"]);
const MAX_PDF_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_CHARS = 24000;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const pdfCache = new Map();

function isOfficialUrl(value) {
    try {
        const url = new URL(value);
        return (url.protocol === "https:" || url.protocol === "http:") &&
            OFFICIAL_HOSTS.has(url.hostname.toLowerCase());
    } catch {
        return false;
    }
}

function looksLikePdf(url, title) {
    return /\.pdf(?:$|[?#])/i.test(String(url || "")) ||
        /\.pdf\b/i.test(String(title || ""));
}

function scoreNotice(notice, terms) {
    const text = [
        notice.title,
        notice.description,
        notice.sourceUrl
    ].join(" ").toLowerCase();

    let score = 0;
    for (const term of terms) {
        if (text.includes(term)) score += term.length > 5 ? 3 : 1;
    }

    if (/exam|examination|semester|timetable|time.?table|schedule/i.test(text)) score += 8;
    if (/practical|lab| प्रयोगात्मक/i.test(text)) score += 5;
    if (/2026.?27|2026-27|odd.?semester/i.test(text)) score += 2;
    return score;
}

async function readPdfNotice(notice) {
    const url = notice.sourceUrl;
    const cached = pdfCache.get(url);
    if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) return cached.value;

    if (!isOfficialUrl(url)) {
        return { title: notice.title, url, publishedAt: notice.publishDate || null, read: false, error: "The document is not hosted on the official BIET domain." };
    }

    try {
        const response = await axios.get(url, {
            responseType: "arraybuffer",
            timeout: 18000,
            maxContentLength: MAX_PDF_BYTES,
            maxBodyLength: MAX_PDF_BYTES,
            maxRedirects: 0,
            headers: { "User-Agent": "BIET-CONNECT-Official-Notice-Reader/1.0" }
        });

        const finalUrl = response.request?.res?.responseUrl || response.config?.url || url;
        if (!isOfficialUrl(finalUrl)) {
            throw new Error("The document redirected away from the official BIET domain.");
        }

        const buffer = Buffer.from(response.data);
        if (buffer.length > MAX_PDF_BYTES) throw new Error("The PDF exceeds the 8 MB reading limit.");
        if (buffer.length < 5 || buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
            throw new Error("The linked file is not a valid PDF.");
        }

        const parsed = await pdfParse(buffer);
        const text = String(parsed.text || "").replace(/\u0000/g, " ").replace(/[ \t]+\n/g, "\n").trim();
        const value = text.length < 80
            ? {
                title: notice.title,
                url,
                publishedAt: notice.publishDate || null,
                read: false,
                pages: parsed.numpages || null,
                error: "The PDF contains no usable selectable text. It may be scanned and needs OCR."
            }
            : {
                title: notice.title,
                url,
                publishedAt: notice.publishDate || null,
                read: true,
                pages: parsed.numpages || null,
                text: text.slice(0, MAX_TEXT_CHARS)
            };

        pdfCache.set(url, { savedAt: Date.now(), value });
        return value;
    } catch (error) {
        const value = {
            title: notice.title,
            url,
            publishedAt: notice.publishDate || null,
            read: false,
            error: String(error.message || "PDF could not be read.").slice(0, 240)
        };
        pdfCache.set(url, { savedAt: Date.now(), value });
        return value;
    }
}

async function retrieveRelevantPdfDocuments(message) {
    const terms = String(message || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter(term => term.length > 2);

    const notices = await require("../models/Notice").find({
        isExternal: true,
        sourceUrl: { $exists: true, $ne: "" }
    })
        .sort({ publishDate: -1 })
        .limit(120)
        .select("title description sourceUrl publishDate")
        .lean();

    const candidates = notices
        .filter(notice => looksLikePdf(notice.sourceUrl, notice.title) && isOfficialUrl(notice.sourceUrl))
        .map(notice => ({ notice, score: scoreNotice(notice, terms) }))
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4);

    return Promise.all(candidates.map(item => readPdfNotice(item.notice)));
}

module.exports = { retrieveRelevantPdfDocuments };
