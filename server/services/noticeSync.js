const axios = require("axios");
const cheerio = require("cheerio");
const Notice = require("../models/Notice");

const OFFICIAL_URL =
    "https://bietjhs.ac.in/pages/notice-announcements";

async function fetchOfficialNotices() {
    const response = await axios.get(OFFICIAL_URL, {
        timeout: 15000,
        headers: {
            "User-Agent": "BIET-CONNECT-NoticeSync/1.0"
        }
    });

    const $ = cheerio.load(response.data);
    const notices = [];

    $("table tr").each((index, row) => {
        const cells = $(row).find("td");

        if (cells.length < 3) return;

        const title = $(cells[1]).text().trim();
        const date = $(cells[2]).text().trim();
        const link = $(row).find("a").last().attr("href");

        if (!title || !link) return;

        notices.push({
            title,
            date,
            url: new URL(link, OFFICIAL_URL).href
        });
    });

    return notices;
}

// Fetch and save notices into MongoDB
async function syncOfficialNotices() {
    const officialNotices = await fetchOfficialNotices();

    let added = 0;
    let updated = 0;

    for (const notice of officialNotices) {
        const parsedDate = new Date(notice.date);
        const validDate = !isNaN(parsedDate.getTime());

        const result = await Notice.updateOne(
            { sourceUrl: notice.url },
            {
                $set: {
                    title: notice.title,
                    description: notice.title,
                    category: "General",
                    postedBy: "Official BIET Jhansi",
                    sourceUrl: notice.url,
                    source: "Official BIET Jhansi Website",
                    officialDate: notice.date,
                    publishDate: validDate ? parsedDate : new Date(),
                    isExternal: true
                }
            },
            { upsert: true }
        );

        if (result.upsertedCount > 0) {
            added++;
        } else if (result.modifiedCount > 0) {
            updated++;
        }
    }

    return {
        totalFetched: officialNotices.length,
        added,
        updated
    };
}

module.exports = {
    fetchOfficialNotices,
    syncOfficialNotices
};