let highlightedSeries = null;
let showRaw = false;

d3.csv("https://raw.githubusercontent.com/passakorn01-create/d3-data-test/main/motion_bills_join_3.csv", function (error, data) {
    if (error) throw error;

    const partyOptions = Array.from(new Set(data.map(d => d.voter_party).filter(Boolean)));
    const personOptions = Array.from(new Set(data.map(d => d.proposer).filter(Boolean)));
    const orgOptions = Array.from(new Set(data.map(d => d.organizations_bill).filter(Boolean)));

    function populateDropdown(id, options) {
        const select = d3.select("#" + id);
        select.selectAll("option")
            .data(options)
            .enter()
            .append("option")
            .attr("value", d => d)
            .text(d => d);
    }

    populateDropdown("partySelect", partyOptions);
    populateDropdown("personSelect", personOptions);
    populateDropdown("orgSelect", orgOptions);

    let previousSelection = {
        party: partyOptions[0],
        person: personOptions[0],
        organization: orgOptions[0]
    };
    let previousSort = "party";
    let lockedAxisOrder = [];

    const { pct: initialPct, count: initialCount } = computePct(data, previousSelection.party, previousSelection.person, previousSelection.organization);
    lockedAxisOrder = Object.keys(initialPct[previousSort]).sort((a, b) => initialPct[previousSort][b] - initialPct[previousSort][a]);

    drawRadarChart(
        data,
        previousSelection.party,
        previousSelection.person,
        previousSelection.organization,
        previousSelection,
        previousSort,
        true,
        lockedAxisOrder,
        initialPct,
        initialCount
    );

    d3.selectAll("#partySelect, #personSelect, #orgSelect, #sortSelect").on("change", function () {
        const selectedParty = d3.select("#partySelect").property("value");
        const selectedPerson = d3.select("#personSelect").property("value");
        const selectedOrg = d3.select("#orgSelect").property("value");
        const selectedSort = d3.select("#sortSelect").property("value");
        const sortChanged = selectedSort !== previousSort;

        const { pct, count } = computePct(data, selectedParty, selectedPerson, selectedOrg);

        if (sortChanged) {
            lockedAxisOrder = Object.keys(pct[selectedSort]).sort((a, b) => pct[selectedSort][b] - pct[selectedSort][a]);
        }

        drawRadarChart(
            data,
            selectedParty,
            selectedPerson,
            selectedOrg,
            previousSelection,
            selectedSort,
            sortChanged,
            lockedAxisOrder,
            pct,
            count
        );

        previousSelection = {
            party: selectedParty,
            person: selectedPerson,
            organization: selectedOrg
        };
        previousSort = selectedSort;
    });

    d3.select("#toggleRaw").on("change", function () {
        showRaw = this.checked;
        const { pct, count } = computePct(data, previousSelection.party, previousSelection.person, previousSelection.organization);
        drawRadarChart(data, previousSelection.party, previousSelection.person, previousSelection.organization, previousSelection, previousSort, false, lockedAxisOrder, pct, count);
    });
});

function computePct(data, party, person, organization) {
    const count = { party: {}, person: {}, organization: {} };
    const total = { party: 0, person: 0, organization: 0 };

    data.forEach(d => {
        ["party", "person", "organization"].forEach(key => {
            const match = (key === "party" && d.voter_party === party) ||
                (key === "person" && d.proposer === person) ||
                (key === "organization" && d.organizations_bill === organization);
            if (match) {
                try {
                    const cats = JSON.parse(d.categories);
                    const weight = 1 / cats.length;
                    cats.forEach(cat => {
                        count[key][cat] = (count[key][cat] || 0) + weight;
                        total[key] += weight;
                    });
                } catch (e) {
                    console.warn("Invalid categories for", key, ":", d.categories);
                }
            }
        });
    });

    const pct = {};
    ["party", "person", "organization"].forEach(key => {
        pct[key] = {};
        Object.keys(count[key]).forEach(cat => {
            pct[key][cat] = count[key][cat] / total[key];
        });
        const maxVal = Math.max(...Object.values(pct[key]));
        Object.keys(pct[key]).forEach(cat => {
            pct[key][cat] = (pct[key][cat] / maxVal) * 100;
        });
    });

    return { pct, count };
}

function drawRadarChart(data, party, person, organization, previousSelection, sortBy, sortChanged, axisOrder, pct, count) {
    d3.select("#chart").selectAll("*").remove();

    const allCats = Array.from(new Set([
        ...Object.keys(pct.party),
        ...Object.keys(pct.person),
        ...Object.keys(pct.organization),
        ...axisOrder
    ]));

    const sortedCats = axisOrder.filter(cat => allCats.includes(cat));
    const remainingCats = allCats.filter(cat => !axisOrder.includes(cat));
    const finalAxisOrder = [...sortedCats, ...remainingCats];

    const radarData = [
        finalAxisOrder.map(cat => ({
            axis: cat,
            value: showRaw ? count.party[cat] || 0 : pct.party[cat] || 0,
            raw: count.party[cat] || 0
        })),
        finalAxisOrder.map(cat => ({
            axis: cat,
            value: showRaw ? count.person[cat] || 0 : pct.person[cat] || 0,
            raw: count.person[cat] || 0
        })),
        finalAxisOrder.map(cat => ({
            axis: cat,
            value: showRaw ? count.organization[cat] || 0 : pct.organization[cat] || 0,
            raw: count.organization[cat] || 0
        }))
    ];

    const changeFlags = {
        partyChanged: previousSelection.party !== party,
        personChanged: previousSelection.person !== person,
        organizationChanged: previousSelection.organization !== organization
    };

    const mycfg = {
        w: 600,
        h: 600,
        maxValue: showRaw ? d3.max(radarData.flat(), d => d.value) || 1 : 100,
        levels: 5,
        ExtraWidthX: 300
    };

    RadarChart.draw("#chart", radarData, mycfg, changeFlags, sortChanged, highlightedSeries);

    const svg = d3.select("#chart")
        .append("svg")
        .attr("width", mycfg.w + 300)
        .attr("height", mycfg.h);

    svg.append("text")
        .attr("class", "title")
        .attr("x", 150)
        .attr("y", 70)
        .attr("font-size", "12px")
        .attr("fill", "#404040")
        .text("Radar chart of category distribution");

    const legend = svg.append("g")
        .attr("class", "legend")
        .attr("height", 100)
        .attr("width", 200)
        .attr("transform", "translate(150, 90)");

    const legendLabels = [party, person, organization];
    const legendColors = d3.schemeCategory10;

    legendLabels.forEach(function (label, i) {
        legend.append("rect")
            .attr("x", 0)
            .attr("y", i * 20)
            .attr("width", 10)
            .attr("height", 10)
            .style("fill", legendColors[i])
            .style("cursor", "pointer")
            .on("click", function () {
                d3.event.stopPropagation();
                highlightedSeries = i;
                drawRadarChart(data, party, person, organization, previousSelection, sortBy, false, axisOrder, pct, count);
            });

        legend.append("text")
            .attr("x", 15)
            .attr("y", i * 20 + 9)
            .attr("font-size", "11px")
            .attr("fill", "#737373")
            .text(label);
    });

    d3.select("body").on("click", function () {
        if (highlightedSeries !== null) {
            highlightedSeries = null;
            drawRadarChart(data, party, person, organization, previousSelection, sortBy, false, axisOrder, pct, count);
        }
    });
}