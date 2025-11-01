var RadarChart = {
    draw: function (id, d, options, changeFlags, sortChanged, highlightedSeries) {
        var cfg = Object.assign({
            radius: 5,
            w: 600,
            h: 600,
            factor: 1,
            factorLegend: 0.85,
            levels: 3,
            maxValue: 0,
            radians: 2 * Math.PI,
            opacityArea: 0.5,
            ToRight: 5,
            TranslateX: 80,
            TranslateY: 30,
            ExtraWidthX: 100,
            ExtraWidthY: 100,
            color: d3.scaleOrdinal(d3.schemeCategory10)
        }, options);

        cfg.maxValue = Math.max(cfg.maxValue, d3.max(d, i => d3.max(i.map(o => o.value))));
        var allAxis = d[0].map(i => i.axis);
        var total = allAxis.length;
        var radius = cfg.factor * Math.min(cfg.w / 2, cfg.h / 2);
        var centerX = cfg.w / 2;
        var centerY = cfg.h / 2;

        var svg = d3.select(id).select("svg");
        if (svg.empty()) {
            svg = d3.select(id)
                .append("svg")
                .attr("width", cfg.w + cfg.ExtraWidthX)
                .attr("height", cfg.h + cfg.ExtraWidthY);
        }
        svg.selectAll("*").remove();

        var g = svg.append("g")
            .attr("transform", "translate(" + cfg.TranslateX + "," + cfg.TranslateY + ")");

        // Circular level lines
        for (var j = 0; j < cfg.levels - 1; j++) {
            var levelFactor = cfg.factor * radius * ((j + 1) / cfg.levels);
            g.selectAll(".levels" + j)
                .data(allAxis)
                .enter()
                .append("line")
                .attr("class", "line")
                .style("stroke", "grey")
                .style("stroke-opacity", "0.75")
                .style("stroke-width", "0.3px")
                .attr("x1", centerX)
                .attr("y1", centerY)
                .attr("x2", centerX)
                .attr("y2", centerY)
                .transition()
                .duration(sortChanged ? 800 : 0)
                .attr("x1", (d, i) => levelFactor * (1 - cfg.factor * Math.sin(i * cfg.radians / total)))
                .attr("y1", (d, i) => levelFactor * (1 - cfg.factor * Math.cos(i * cfg.radians / total)))
                .attr("x2", (d, i) => levelFactor * (1 - cfg.factor * Math.sin((i + 1) * cfg.radians / total)))
                .attr("y2", (d, i) => levelFactor * (1 - cfg.factor * Math.cos((i + 1) * cfg.radians / total)))
                .attr("transform", "translate(" + (centerX - levelFactor) + "," + (centerY - levelFactor) + ")");
        }

        // Radial axis lines
        g.selectAll(".radial-axis")
            .data(allAxis)
            .enter()
            .append("line")
            .attr("class", "radial-axis")
            .style("stroke", "grey")
            .style("stroke-width", "1px")
            .attr("x1", centerX)
            .attr("y1", centerY)
            .attr("x2", centerX)
            .attr("y2", centerY)
            .transition()
            .duration(sortChanged ? 800 : 0)
            .attr("x2", (d, i) => centerX * (1 - cfg.factor * Math.sin(i * cfg.radians / total)))
            .attr("y2", (d, i) => centerY * (1 - cfg.factor * Math.cos(i * cfg.radians / total)));

        // Axis labels
        var axis = g.selectAll(".axis")
            .data(allAxis)
            .enter()
            .append("g")
            .attr("class", "axis");

        axis.append("text")
            .attr("class", "legend")
            .text(d => d)
            .style("font-family", "sans-serif")
            .style("font-size", "11px")
            .attr("text-anchor", "middle")
            .attr("dy", "1.5em")
            .attr("x", centerX)
            .attr("y", centerY)
            .transition()
            .duration(sortChanged ? 800 : 0)
            .attr("x", (d, i) => centerX * (1 - cfg.factorLegend * Math.sin(i * cfg.radians / total)) - 60 * Math.sin(i * cfg.radians / total))
            .attr("y", (d, i) => centerY * (1 - Math.cos(i * cfg.radians / total)) - 20 * Math.cos(i * cfg.radians / total));

        // Radar shapes and dots
        d.forEach(function (y, series) {
            const color = cfg.color(series);
            const nodes = [];

            y.forEach((j, i) => {
                if (j.value > 0) {
                    const angle = i * cfg.radians / total;
                    const x = centerX * (1 - (j.value / cfg.maxValue) * cfg.factor * Math.sin(angle));
                    const yVal = centerY * (1 - (j.value / cfg.maxValue) * cfg.factor * Math.cos(angle));
                    nodes.push({ x, y: yVal });
                }
            });

            let touchesCenter = nodes.some(n => {
                const dx = n.x - centerX;
                const dy = n.y - centerY;
                return Math.sqrt(dx * dx + dy * dy) < 0.5;
            });

            if (!touchesCenter) {
                nodes.push({ x: centerX, y: centerY });
            }

            const polygonPoints = nodes
                .map(pt => {
                    const dx = pt.x - centerX;
                    const dy = pt.y - centerY;
                    const angle = Math.atan2(dy, dx);
                    return { ...pt, angle };
                })
                .sort((a, b) => a.angle - b.angle)
                .map(pt => [pt.x, pt.y]);

            const polygon = g.selectAll(".radar-chart-serie" + series)
                .data([polygonPoints]);

            const shouldAnimate =
                sortChanged ||
                (series === 0 && changeFlags.partyChanged) ||
                (series === 1 && changeFlags.personChanged) ||
                (series === 2 && changeFlags.organizationChanged);

            polygon.enter()
                .append("polygon")
                .attr("class", "radar-chart-serie" + series)
                .style("stroke-width", "2px")
                .style("stroke", color)
                .style("fill", color)
                .attr("points", Array(polygonPoints.length).fill(centerX + "," + centerY).join(" "))
                .merge(polygon)
                .transition()
                .duration(shouldAnimate ? 1500 : 0)
                .attr("points", polygonPoints.map(pt => pt[0] + "," + pt[1]).join(" "))
                .style("fill-opacity", highlightedSeries === null || highlightedSeries === series ? cfg.opacityArea : 0.1)
                .style("stroke-opacity", highlightedSeries === null || highlightedSeries === series ? 1 : 0.2);

            const circleGroup = g.selectAll(".radar-circle-serie" + series)
                .data(y);

            const circles = circleGroup.enter()
                .append("circle")
                .attr("class", "radar-circle-serie" + series)
                .attr("r", cfg.radius)
                .attr("cx", centerX)
                .attr("cy", centerY)
                .style("fill", color);

            circles.append("title")
                .text(j => `จำนวนจริง: ${j.raw || 0}`);

            circles.merge(circleGroup)
                .transition()
                .duration(shouldAnimate ? 1500 : 0)
                .attr("cx", (j, i) => centerX * (1 - (Math.max(j.value, 0) / cfg.maxValue) * cfg.factor * Math.sin(i * cfg.radians / total)))
                .attr("cy", (j, i) => centerY * (1 - (Math.max(j.value, 0) / cfg.maxValue) * cfg.factor * Math.cos(i * cfg.radians / total)))
                .style("fill-opacity", highlightedSeries === null || highlightedSeries === series ? 0.9 : 0.2);
        });
    }
};

// Make RadarChart globally accessible
window.RadarChart = RadarChart;