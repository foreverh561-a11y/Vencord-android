/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { SearchableSelect, SelectOption } from "@vencord/discord-types";
import { filters, waitFor } from "@webpack";
import type { ComponentType } from "react";

let ComboBox: ComponentType<{
    label?: string;
    hideLabel: boolean;
    placeholder?: string;
    selectionMode: "single" | "multiple";
    options: (SelectOption & { id: string; })[];
    value: unknown;
    onSelectionChange(value: unknown): void;
    closeOnSelect?: boolean;
    maxOptionsVisible?: number;
    disabled?: boolean;
    autoFocus?: boolean;
    onQueryChange?(query: string): void;
    onBlur?(): void;
}> | undefined;

// The legacy SearchableSelect wrapper isn't included in every Discord bundle.
waitFor(filters.componentByCode("showChevronButton:", "selectOnBlur:", "maxOptionsVisible:", "onQueryChange:"), component => ComboBox = component);

export const AndroidSearchableSelect: SearchableSelect = ({
    options, value, multi, placeholder, onChange, closeOnSelect, maxVisibleItems, isDisabled, autoFocus, onSearchChange, onBlur
}) => {
    if (ComboBox) {
        return (
            <ComboBox
                label={placeholder}
                hideLabel
                placeholder={placeholder}
                selectionMode={multi ? "multiple" : "single"}
                options={options.map(option => ({ ...option, id: String(option.key ?? option.value) }))}
                value={value}
                onSelectionChange={onChange}
                closeOnSelect={closeOnSelect}
                maxOptionsVisible={maxVisibleItems}
                disabled={isDisabled}
                autoFocus={autoFocus}
                onQueryChange={onSearchChange}
                onBlur={onBlur}
            />
        );
    }

    // Keep the filters usable while Discord's combo box is unavailable.
    const selected = options.flatMap((option, index) =>
        (multi ? value?.includes(option.value) : option.value === value) ? [String(index)] : []);
    return (
        <select
            aria-label={placeholder}
            style={{ width: "100%", height: 40, color: "var(--text-default)", background: "var(--background-base-low)" }}
            multiple={multi}
            disabled={isDisabled}
            autoFocus={autoFocus}
            value={multi ? selected : selected[0] ?? ""}
            onChange={event => {
                const values = Array.from(event.currentTarget.selectedOptions, option => options[Number(option.value)].value);
                onChange(multi ? values : values[0]);
            }}
            onBlur={onBlur}
        >
            {!multi && <option disabled value="">{placeholder}</option>}
            {options.map(({ label, disabled }, index) => <option key={index} value={index} disabled={disabled}>{label}</option>)}
        </select>
    );
};
