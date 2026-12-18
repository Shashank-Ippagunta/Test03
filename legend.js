// =====================================================================
//  legend.js  -  legend panel with a 3D | KML toggle, and the filter
// ---------------------------------------------------------------------
//  3D legend : standard category classes across all tilesets.
//  KML legend: style groups of the KML in the project picked in
//              "Navigate To" (all KML when no project is picked).
//  The filter dropdown always matches the legend that is showing.
//  The 3D | 2D | All view toggle (navigation.js) also sets the legend:
//  3D -> 3D legend, 2D -> KML legend, All -> use these buttons.
// =====================================================================

import { state, onRefresh } from "./state.js";
import { classesInUse, otherClass } from "./categories.js";
import { refreshStyles } from "./tilesets.js";
import { applyKmlFilter } from "./kml.js";
import { el } from "./utils.js";

export function createLegend(viewer, adapters, kmlLayers) {
    const filter = el("select", "cv-control cv-filter");

    const panel = el("div", "cv-panel cv-legend");
    const header = el("div", "cv-legend-header");
    const title = el("span", "cv-legend-title");
    const toggle = el("div", "cv-toggle");
    const btn3d = el("button", null, "3D");
    const btnKml = el("button", null, "KML");
    toggle.append(btn3d, btnKml);
    header.append(title, toggle);
    const list = el("div", "cv-legend-list");
    panel.append(header, list);
    viewer.container.append(filter, panel);

    btn3d.addEventListener("click", () => setLegendMode("3d"));
    btnKml.addEventListener("click", () => setLegendMode("kml"));

    filter.addEventListener("change", () => {
        if (state.legendMode === "kml") {
            state.selectedKmlGroup = filter.value;
            applyKmlFilter(legendKmlLayers(), filter.value);
        } else {
            state.selectedClass = filter.value;
            refreshStyles(adapters);
        }
        render();
    });

    // KML layers the legend describes.
    function legendKmlLayers() {
        const project = state.activeProject;
        if (project && project.kmlLayers.length) return project.kmlLayers;
        return kmlLayers;
    }

    // ---- Helpers --------------------------------------------------------
    function setOptions(options, value) {
        filter.replaceChildren(...options.map(([text, v]) => new Option(text, v)));
        filter.value = value;
        if (filter.value !== value) filter.value = "ALL";
    }

    function addRow(swatch, label) {
        const row = el("div", "cv-legend-row");
        row.append(swatch, el("span", "cv-legend-label", label));
        list.append(row);
    }

    function colourSwatch(color, kind) {
        const s = el("span", "cv-swatch" + (kind === "Line" ? " cv-swatch-line" : ""));
        s.style.background = color ? color.withAlpha(1.0).toCssColorString() : "transparent";
        return s;
    }

    function updateButtons() {
        // A legend is unavailable when its data is hidden or missing.
        btn3d.disabled = state.viewMode === "2d" || adapters.length === 0;
        btnKml.disabled = state.viewMode === "3d" || kmlLayers.length === 0;
        btn3d.classList.toggle("active", state.legendMode === "3d");
        btnKml.classList.toggle("active", state.legendMode === "kml");
    }

    // ---- Rendering ------------------------------------------------------
    function render3d() {
        title.textContent = "Category Legend";
        const entries = classesInUse(adapters);
        if (entries.length === 0) list.append(el("div", "cv-muted", "No categories found yet"));
        entries.forEach(({ cls, count }) => {
            if (state.selectedClass !== "ALL" && cls.name !== state.selectedClass) return;
            addRow(colourSwatch(cls.color),
                cls === otherClass ? `Other categories (${count})` : cls.name);
        });
        setOptions(
            [["All Categories", "ALL"], ...entries.map(e => [e.cls.name, e.cls.name])],
            state.selectedClass);
    }

    function renderKml() {
        title.textContent = "KML Legend";
        const layers = legendKmlLayers();
        const options = [["All Styles", "ALL"]];
        if (layers.length === 0) list.append(el("div", "cv-muted", "No KML loaded"));

        layers.forEach(layer => {
            list.append(el("div", "cv-legend-subtitle", layer.name));
            if (layer.groups.length === 0) list.append(el("div", "cv-muted", "No styled objects"));
            layer.groups.forEach(group => {
                const value = `${layer.index}::${group.key}`;
                options.push([layers.length > 1 ? `${layer.name}: ${group.label}` : group.label, value]);
                if (state.selectedKmlGroup !== "ALL" && value !== state.selectedKmlGroup) return;
                let swatch;
                if (group.image) {
                    swatch = el("img", "cv-swatch cv-swatch-icon");
                    swatch.src = group.image;
                    swatch.alt = "";
                } else {
                    swatch = colourSwatch(group.color, group.kind);
                }
                addRow(swatch, `${group.label} (${group.entities.length})`);
            });
        });
        setOptions(options, state.selectedKmlGroup);
    }

    function render() {
        list.replaceChildren();
        updateButtons();
        if (state.legendMode === "kml") renderKml();
        else render3d();
    }

    // ---- Public ---------------------------------------------------------

    // Shows every KML object again, so nothing stays hidden by a filter
    // that is no longer on screen.
    function resetKmlFilter() {
        applyKmlFilter(kmlLayers, "ALL");
        state.selectedKmlGroup = "ALL";
    }

    function setLegendMode(mode) {
        if (mode === "kml" && kmlLayers.length === 0) mode = "3d";
        if (mode === "3d" && adapters.length === 0 && kmlLayers.length) mode = "kml";
        if (state.legendMode === "kml" && mode !== "kml") resetKmlFilter();
        state.legendMode = mode;
        render();
    }

    // Called when a different project is picked in "Navigate To".
    function projectChanged() {
        resetKmlFilter();
        render();
    }

    onRefresh(render);
    setLegendMode(state.legendMode);
    return { render, setLegendMode, projectChanged };
}
