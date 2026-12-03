/**
 * Write a reference for today's date into the ref div
 */
function populateReference(){
    var d = new Date();
    document.getElementById('ref').innerHTML = ["<p>Tomkins, M., Huck, J. J., Dortch, J., Hughes P. D., Kirkbride, M. & Barr, I. (", d.getFullYear(),"). SHED Earth. <a href=\"http://www.shed.earth/shedcalc\">http://shed.earth</a>. <em>Accessed ", d.getDate(), "/", d.getMonth()+1, "/", d.getFullYear(), ".</em></p>"].join('');
}

/**
 * Display a message in place of the results table
 */
function showNoResults(message) {
    const tableBody = document.getElementById('data-table-body');
    tableBody.innerHTML = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 7;
    td.textContent = message;
    tr.appendChild(td);
    tableBody.appendChild(tr);
}

/**
 * write data stored by the calculator page into the results table
 */
function populateTableAndChart() {

    // get the 'data' entry from session storage
    let storedData = null;
    try {
        storedData = sessionStorage.getItem('data');
    } catch (e) {
        console.error('Error reading session storage:', e);
    }
    if (!storedData) {
        showNoResults('No results found. Please return to the home page and run the calculation.');
        return;
    }

    let outputs;
    try {
        outputs = JSON.parse(storedData);
    } catch (e) {
        console.error('Error parsing stored data:', e);
        showNoResults('The stored results could not be read. Please return to the home page and run the calculation again.');
        return;
    }

    // create table body
    const tableBody = document.getElementById('data-table-body');
    tableBody.innerHTML = ''; // Clear existing rows

    // loop through each data object to get the contents
    outputs.forEach(row => {
        
        // construct table row
        const tr = document.createElement('tr');

        // load data into table cells
        ['name', 'lat', 'lng', 'mean', 'mad', 'age', 'errors'].forEach(key => {
            const td = document.createElement('td');
            td.textContent = row[key];
            tr.appendChild(td);
        });

        // append table row
        tableBody.appendChild(tr);
    });
    
    // plot the chart, and re-plot it if the window size changes (so that it stays matched to the table width)
    plotChart(outputs);
    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => plotChart(outputs), 150);
    });
}

/**
 * Listener for when page is loaded
 */
function onload(){
    populateReference();
    populateTableAndChart();
}


// Chart sizing
const CHART_MIN_WIDTH = 600;        // width used for small datasets (if the table is at least this wide)
const CHART_PX_PER_SAMPLE = 25;     // horizontal space wanted per sample before the chart starts to widen
const CHART_PX_PER_LABEL = 30;      // minimum horizontal space per x-axis label

/**
 * Plot chart using D3
 */
function plotChart(outputs) {

    // keep each sample's position in the table (1-based), then drop any without a valid age / error
    const points = outputs
        .map((row, i) => ({ ...row, order: i + 1 }))
        .filter(row => Number.isFinite(row.age) && Number.isFinite(row.errors));

    if (points.length === 0) {
        console.error('Error: Missing age or error data.');
        return;
    }

    // y-axis runs from 0 (or below, if any ages are negative) to the largest age + error, rounded out to a multiple of 5
    const ymax = Math.max(5, 5 * Math.ceil(d3.max(points, d => d.age + d.errors) / 5));
    const ymin = Math.min(0, 5 * Math.floor(d3.min(points, d => d.age - d.errors) / 5));

    // Set up chart dimensions: widen the chart for larger datasets, up to the width of the results table
    //  (or of the page column, if that is narrower - on small screens the table can overflow it)
    const margin = { top: 40, right: 30, bottom: 50, left: 60 };
    const table = document.getElementById('data-table-body').closest('table');
    const maxWidth = Math.min(table.getBoundingClientRect().width, table.parentElement.clientWidth);
    const wantedWidth = Math.max(CHART_MIN_WIDTH, margin.left + margin.right + (outputs.length + 1) * CHART_PX_PER_SAMPLE);
    const width = Math.floor(maxWidth > 0 ? Math.min(wantedWidth, maxWidth) : CHART_MIN_WIDTH);
    const height = 600;
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;

    // Remove previous chart (if exists)
    d3.select("#chart").selectAll("*").remove();

    // Create an SVG element
    const svg = d3.select("#chart")
        .attr("width", width)
        .attr("height", height)
        .append("g")
        .attr("transform", `translate(${margin.left}, ${margin.top})`);

    // Define scales (X-axis starts at 1 instead of 0)
    const xScale = d3.scaleLinear()
        .domain([0, outputs.length + 1])  // Start at 1
        .range([0, chartWidth]);

    const yScale = d3.scaleLinear()
        .domain([ymin, ymax])
        .range([chartHeight, 0]);

    // Define axes: limit the number of x-axis labels to what fits, and only label whole sample numbers
    const maxLabels = Math.max(2, Math.floor(chartWidth / CHART_PX_PER_LABEL));
    const xTicks = xScale.ticks(Math.min(outputs.length + 1, maxLabels)).filter(Number.isInteger);
    const xAxis = d3.axisBottom(xScale).tickValues(xTicks).tickFormat(d3.format("d"));
    const yAxis = d3.axisLeft(yScale);

    // shrink the points when they are close together
    const spacing = chartWidth / (outputs.length + 1);
    const radius = Math.max(1.5, Math.min(4, spacing / 3));

    // Add axes to the SVG
    svg.append("g")
        .attr("transform", `translate(0, ${chartHeight})`)
        .call(xAxis)
        .append("text")
        .attr("x", chartWidth / 2)
        .attr("y", 40)
        .attr("fill", "black")
        .style("text-anchor", "middle")
        .text("Sample Order");

    svg.append("g")
        .call(yAxis)
        .append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -chartHeight / 2)
        .attr("y", -50)
        .attr("fill", "black")
        .style("text-anchor", "middle")
        .text("Age (ka)");

    // Add title
    svg.append("text")
        .attr("x", chartWidth / 2)
        .attr("y", -10)
        .attr("fill", "black")
        .style("text-anchor", "middle")
        .style("font-size", "16px")
        .text("Estimated Sample Ages");

    // Plot error bars
    svg.selectAll(".error-bar")
        .data(points)
        .enter()
        .append("line")
        .attr("x1", d => xScale(d.order))
        .attr("x2", d => xScale(d.order))
        .attr("y1", d => yScale(d.age - d.errors))
        .attr("y2", d => yScale(d.age + d.errors))
        .attr("stroke", "black")
        .attr("stroke-width", 1);

    // Plot age points
    svg.selectAll(".age-point")
        .data(points)
        .enter()
        .append("circle")
        .attr("cx", d => xScale(d.order))
        .attr("cy", d => yScale(d.age))
        .attr("r", radius)
        .attr("fill", "black");
}