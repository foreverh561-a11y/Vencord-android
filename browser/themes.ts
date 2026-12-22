/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { getThemeInfo } from "@main/themes";

const themeStore = DataStore.createStore("VencordThemes", "VencordThemeData");

export const webThemes: typeof VencordNative.themes = {
    uploadTheme: (fileName: string, fileData: string) => DataStore.set(fileName, fileData, themeStore),
    deleteTheme: (fileName: string) => DataStore.del(fileName, themeStore),
    getThemesList: () => DataStore.entries(themeStore).then(entries =>
        entries.map(([name, css]) => getThemeInfo(css, name.toString()))
    ),
    getThemeData: (fileName: string) => DataStore.get(fileName, themeStore),
    getSystemValues: async () => ({}),

    openFolder: async () => Promise.reject("themes:openFolder is not supported on web"),
};
