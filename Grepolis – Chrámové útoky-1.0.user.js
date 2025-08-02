// ==UserScript==
// @name         Grepolis – Chrámové útoky
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Helper script for monitoring temple attacks and supports
// @author       Waizo
// @match        *://*.grepolis.com/game/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const DISCORD_WEBHOOK_URL = "https://discord.com/api/webhooks/1401194290394431539/L9ySkxnjhgPd_GmdnWUh3iHk1K7FKJtz3KzkjG5XHbzTus7IRbNEsB2SE5lUx3sjci4J";
    const SUPPORT_UPDATE_INTERVAL = 3 * 60 * 1000; // 3 minúty

    let lastTempleStates = {};
    let lastSupportReportTimestamps = {};

    //logToDiscord("🚀 Skript spustený – sledujem chrámové útoky");

    const observer = new MutationObserver(() => {
        processTempleData();
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    function processTempleData() {
        const items = document.querySelectorAll('.content.js-dropdown-item-list .temple_command');
        const updatedStates = {};
        const now = Date.now();

        items.forEach(item => {
            const templeName = item.querySelector('.gp_town_link')?.textContent?.trim() || 'Neznámy chrám';
            const attackCount = parseInt(item.querySelector('.incoming_attacks .value')?.textContent?.trim() || "0", 10);
            const supportCount = parseInt(item.querySelector('.incoming_support .value')?.textContent?.trim() || "0", 10);
            const arrivalTime = item.querySelector('.details_wrapper .time')?.textContent?.trim() || null;

            const lastState = lastTempleStates[templeName] || { attack: 0, support: 0 };
            const lastSupportReportTime = lastSupportReportTimestamps[templeName] || 0;

            // 🔔 Change in number of supports (max once every 3 minutes)
            if (supportCount !== lastState.support) {
                if (now - lastSupportReportTime >= SUPPORT_UPDATE_INTERVAL) {
                    const msg = `⛩️ Chrám: ${templeName}
⚔️ Útokov: ${attackCount}${arrivalTime ? ` (${arrivalTime})` : ''}
🛡️ Podpôr: ${supportCount}`;
                    logToDiscord(msg);
                    lastSupportReportTimestamps[templeName] = now;
                } else {
                    console.log(`[SKIP] Zmena podpôr pre chrám "${templeName}" ignorovaná – čakám 3 minúty`);
                }
            }

            // 🔔 Change in number of attacks (only if increased)
            if (attackCount > lastState.attack) {
                const msg = `⛩️ Chrám: ${templeName}
⚔️ Útokov: ${attackCount}${arrivalTime ? ` (${arrivalTime})` : ''}
🛡️ Podpôr: ${supportCount}`;
                logToDiscord(msg);
            }

            updatedStates[templeName] = { attack: attackCount, support: supportCount };
        });

       // 🔍 Detecting temples that disappeared or where attacks ended
        for (const templeName in lastTempleStates) {
            const previous = lastTempleStates[templeName];
            const current = updatedStates[templeName];

            // Temple disappeared from DOM – it might have been removed, but there were attacks before
            if (!current && previous.attack > 0) {
                logToDiscord(`✅ Chrámové útoky skončili alebo boli odvolané: Chrám ${templeName}`);
            }

            // Temple remained, but attacks ended
            if (current && previous.attack > 0 && current.attack === 0) {
                logToDiscord(`✅ Chrámové útoky skončili alebo boli odvolané: Chrám ${templeName}`);
            }
        }

        lastTempleStates = updatedStates;
    }

    function logToDiscord(text) {
        console.log("[LOG]", text);
        fetch(DISCORD_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: text })
        }).catch(error => {
            console.error("⚠️ Error during logging:", error);
        });
    }
})();
