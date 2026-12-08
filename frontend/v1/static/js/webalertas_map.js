// Dashboard WebAlertas - Mapa Avanzado con Animaciones
// Variables globales
let map, mapView;
let alertLayer, dependenciaLayer;
let selectedAlertLevel = null;
let rightPanelOpen = true;
let data = [], paused = false;
let scrollY = 0;
const speed = 0.3;

// Datos de ejemplo para las alertas
const alertData = [
    { id: 1, nombre: "Puesto Tumbes", tipo: "Alta", outliers: 5, lat: -3.5568, lon: -80.4529, nacionalidad: "Venezuela", sexo: "Masculino", edad: "25-35", tramite: "Residencia" },
    { id: 2, nombre: "Puesto Piura", tipo: "Media", outliers: 3, lat: -5.1945, lon: -80.6328, nacionalidad: "Colombia", sexo: "Femenino", edad: "18-25", tramite: "Turismo" },
    { id: 3, nombre: "Puesto Lima", tipo: "Baja", outliers: 1, lat: -12.0464, lon: -77.0428, nacionalidad: "Ecuador", sexo: "Masculino", edad: "35-45", tramite: "Trabajo" },
    { id: 4, nombre: "Puesto Arequipa", tipo: "Alta", outliers: 4, lat: -16.4090, lon: -71.5375, nacionalidad: "Venezuela", sexo: "Femenino", edad: "25-35", tramite: "Residencia" },
    { id: 5, nombre: "Puesto Cusco", tipo: "Media", outliers: 2, lat: -13.5319, lon: -71.9675, nacionalidad: "Colombia", sexo: "Masculino", edad: "18-25", tramite: "Turismo" },
    { id: 6, nombre: "Puesto Tacna", tipo: "Alta", outliers: 6, lat: -18.0066, lon: -70.2463, nacionalidad: "Chile", sexo: "Femenino", edad: "25-35", tramite: "Comercio" },
    { id: 7, nombre: "Puesto Iquitos", tipo: "Media", outliers: 3, lat: -3.7491, lon: -73.2538, nacionalidad: "Brasil", sexo: "Masculino", edad: "18-25", tramite: "Turismo" }
];

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    initMap();
    initRightPanel();
    initCharts();
    initWidgets();
    loadAlertData();
    startScrollAnimation();
});

// Inicializar mapa
function initMap() {
    require([
        "esri/Map",
        "esri/views/MapView",
        "esri/layers/GeoJSONLayer",
        "esri/layers/FeatureLayer",
        "esri/Graphic",
        "esri/layers/GraphicsLayer",
        "esri/geometry/geometryEngine",
        "esri/symbols/SimpleFillSymbol",
        "esri/symbols/SimpleMarkerSymbol",
        "esri/symbols/SimpleLineSymbol",
        "esri/Color",
        "esri/PopupTemplate",
        "esri/popup/content/CustomContent",
        "esri/widgets/Legend",
        "esri/widgets/LayerList",
        "esri/widgets/Expand",
        "esri/renderers/SimpleRenderer",
        "esri/renderers/visualVariables/SizeVariable",
        "esri/renderers/HeatmapRenderer",
        "esri/layers/MapImageLayer",
        "esri/layers/GroupLayer",
        "esri/renderers/ClassBreaksRenderer",
        "esri/widgets/BasemapGallery",
        "esri/Basemap"
    ], function(Map, MapView, GeoJSONLayer, FeatureLayer, Graphic, GraphicsLayer, geometryEngine, SimpleFillSymbol, SimpleMarkerSymbol, SimpleLineSymbol, Color, PopupTemplate, CustomContent, Legend, LayerList, Expand, SimpleRenderer, SizeVariable, HeatmapRenderer, MapImageLayer, GroupLayer, ClassBreaksRenderer, BasemapGallery, Basemap) {
        
        // Crear mapa
        map = new Map({
            basemap: "dark-gray-vector"
        });

        // Crear vista del mapa
        mapView = new MapView({
            container: "viewDiv",
            map: map,
            center: [-75.0152, -9.1900], // Centro de Perú
            zoom: 6,
            constraints: {
                rotationEnabled: false
            }
        });

        // Crear capa de alertas con animaciones
        createAnimatedAlertLayer();

        // Agregar widgets
        const legend = new Legend({
            view: mapView,
            container: document.createElement("div")
        });
        
        const layerList = new LayerList({
            view: mapView
        });

        const expand = new Expand({
            view: mapView,
            content: layerList,
            expandIconClass: "esri-icon-layer-list",
            expandTooltip: "Lista de capas"
        });

        mapView.ui.add(legend, "bottom-left");
        mapView.ui.add(expand, "top-right");

        // Eventos del mapa
        mapView.when(function() {
            console.log("Mapa cargado correctamente");
            startMapAnimations();
        });

        // Guardar viewpoint inicial
        mapView.when(function() {
            mapView.watch("extent", function() {
                if (!initialViewpoint) {
                    initialViewpoint = mapView.extent.clone();
                }
            });
        });
    });
}

// Variables globales para animaciones
let alerts = { yellow: [], orange: [], red: [] };
let animationInterval;
let growing = true;

// Crear capa de alertas con animaciones
function createAnimatedAlertLayer() {
    const graphicsLayer = new GraphicsLayer({ 
        listMode: "hide" // Ocultar la capa en el LayerList
    });

    // Crear alertas dinámicas con múltiples círculos
    alertData.forEach(alert => {
        const color = getAlertColor(alert.outliers);
        if (color) {
            const circles = [];
            for (let i = 0; i < 3; i++) {
                const circle = new Graphic({
                    geometry: {
                        type: "point",
                        longitude: alert.lon,
                        latitude: alert.lat
                    },
                    symbol: {
                        type: "simple-marker",
                        color: color,
                        size: `${10 + i * 10}px`,
                        outline: { color: "black", width: 2 }
                    },
                    visible: true,
                    attributes: {
                        id: alert.id,
                        nombre: alert.nombre,
                        tipo: alert.tipo,
                        outliers: alert.outliers,
                        nacionalidad: alert.nacionalidad,
                        sexo: alert.sexo,
                        edad: alert.edad,
                        tramite: alert.tramite
                    },
                    popupTemplate: {
                        title: "{nombre}",
                        content: createPopupContent()
                    }
                });
                circles.push(circle);
                graphicsLayer.add(circle);
            }
            alerts[color].push(circles);
        }
    });

    map.layers.add(graphicsLayer);

    // Iniciar animación
    startAnimation();

    // Evento click en los gráficos
    mapView.on("click", function(event) {
        mapView.hitTest(event).then(function(response) {
            if (response.results.length > 0) {
                const graphic = response.results[0].graphic;
                if (graphic && graphic.attributes) {
                    updateInfoPanel(graphic.attributes);
                }
            }
        });
    });
}

// Crear contenido del popup
function createPopupContent() {
    return `
        <div class="popup-container">
            <div class="chart-section">
                <canvas id="popupChart" width="400" height="200"></canvas>
            </div>
            <div class="grilla-section">
                <table class="popup-table">
                    <thead>
                        <tr>
                            <th>Nacionalidad</th>
                            <th>Sexo</th>
                            <th>Edad</th>
                            <th>Trámite</th>
                            <th>Outliers</th>
                        </tr>
                    </thead>
                    <tbody id="popupTableBody">
                        <!-- Datos se llenarán dinámicamente -->
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// Obtener color según el nivel de alerta
function getAlertColor(outliers) {
    if (outliers < 3 && outliers > 0) return "yellow";
    if (outliers < 4 && outliers > 2) return "orange";
    if (outliers > 3) return "red";
    return null;
}

// Animar punto seleccionado
function animatePoint(graphic) {
    const symbol = graphic.symbol;
    const originalSize = symbol.size;
    
    // Animación de pulso
    let scale = 1;
    const animate = () => {
        scale += 0.1;
        if (scale > 1.5) scale = 1;
        
        symbol.size = originalSize * scale;
        graphic.symbol = symbol;
        
        if (scale < 1.5) {
            requestAnimationFrame(animate);
        }
    };
    
    animate();
}

// Función para iniciar la animación de las alertas
function startAnimation() {
    let currentSize = 5; // Tamaño inicial
    animationInterval = setInterval(() => {
        if (growing) {
            currentSize += 2; // Incrementar tamaño
            if (currentSize >= 20) growing = false; // Llegar al tamaño máximo
        } else {
            currentSize -= 2; // Decrementar tamaño
            if (currentSize <= 5) growing = true; // Regresar al tamaño mínimo
        }
        
        // Actualizar los tamaños de los círculos para todas las alertas
        Object.values(alerts).forEach(colorAlerts => {
            colorAlerts.forEach(alertGroup => {
                alertGroup.forEach((circle, index) => {
                    if (circle.visible) {
                        circle.symbol = {
                            type: "simple-marker",
                            color: circle.symbol.color,
                            size: `${currentSize + index * 4}px`,
                            outline: { color: "black", width: 2 }
                        };
                    }
                });
            });
        });
    }, 50); // Intervalo más rápido para una animación fluida
}

// Función para detener la animación
function stopAnimation() {
    clearInterval(animationInterval);
}

// Iniciar animaciones del mapa
function startMapAnimations() {
    // La animación principal ya se inicia en createAnimatedAlertLayer
    console.log("Animaciones del mapa iniciadas");
}

// Actualizar panel de información
function updateInfoPanel(feature) {
    const detailsTab = document.getElementById('details-tab');
    detailsTab.innerHTML = `
        <h5>${feature.nombre}</h5>
        <div class="detail-item">
            <strong>Tipo de Alerta:</strong> ${feature.tipo}
        </div>
        <div class="detail-item">
            <strong>Número de Outliers:</strong> ${feature.outliers}
        </div>
        <div class="detail-item">
            <strong>Nacionalidad:</strong> ${feature.nacionalidad}
        </div>
        <div class="detail-item">
            <strong>Sexo:</strong> ${feature.sexo}
        </div>
        <div class="detail-item">
            <strong>Edad:</strong> ${feature.edad}
        </div>
        <div class="detail-item">
            <strong>Trámite:</strong> ${feature.tramite}
        </div>
        <div class="detail-item">
            <strong>Estado:</strong> Activo
        </div>
        <div class="detail-item">
            <strong>Última Actualización:</strong> ${new Date().toLocaleString()}
        </div>
    `;
    
    // Cambiar a la pestaña de detalles
    switchTab('details');
}

// Cambiar pestañas del panel derecho
function switchTab(tabName) {
    // Remover clase active de todos los botones y contenidos
    document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    // Activar la pestaña seleccionada
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
    document.getElementById(`${tabName}-tab`).classList.add('active');
}

// Inicializar panel derecho
function initRightPanel() {
    // Event listeners para las pestañas
    document.querySelectorAll('.tab-button').forEach(button => {
        button.addEventListener('click', function() {
            const tabName = this.getAttribute('data-tab');
            switchTab(tabName);
        });
    });

    // Cargar datos iniciales
    loadAlertsList();
}

// Cargar lista de alertas
function loadAlertsList() {
    const alertsList = document.getElementById('alerts-list');
    alertsList.innerHTML = '';
    
    alertData.forEach(alert => {
        const alertItem = document.createElement('div');
        alertItem.className = 'alert-item';
        alertItem.innerHTML = `
            <div class="alert-header">
                <span class="alert-name">${alert.nombre}</span>
                <span class="alert-type alert-${alert.tipo.toLowerCase()}">${alert.tipo}</span>
            </div>
            <div class="alert-details">
                <span>Outliers: ${alert.outliers}</span>
                <span>Nacionalidad: ${alert.nacionalidad}</span>
            </div>
        `;
        
        alertItem.addEventListener('click', function() {
            updateInfoPanel(alert);
            // Centrar mapa en el punto
            if (mapView) {
                mapView.goTo({
                    center: [alert.lon, alert.lat],
                    zoom: 10
                });
            }
        });
        
        alertsList.appendChild(alertItem);
    });
}

// Cargar datos de alertas
function loadAlertData() {
    // Simular carga de datos con animación
    setTimeout(() => {
        console.log("Datos de alertas cargados");
        renderList();
    }, 1000);
}

// Renderizar lista con animación
function renderList() {
    const scrollContent = document.getElementById('scrollContent');
    if (!scrollContent) return;
    
    scrollContent.innerHTML = "";
    
    for (let i = 0; i < 2; i++) {
        alertData.forEach((item, index) => {
            const div = document.createElement("div");
            const alertClass = getAlertClass(item.outliers);
            div.className = `news-item ${alertClass}`;
            div.innerHTML = `<a onclick="showDetail(${index})">🗂️ ${item.tramite} – ${item.nombre} (${item.outliers} outliers)</a>`;
            scrollContent.appendChild(div);
        });
    }
    
    startScroll();
}

// Obtener clase de alerta
function getAlertClass(outliers) {
    if (outliers <= 3) return "low";
    if (outliers <= 5) return "medium";
    return "high";
}

// Mostrar detalle
function showDetail(index) {
    const item = alertData[index % alertData.length];
    paused = true;
    
    const detailContent = document.getElementById('detailContent');
    if (detailContent) {
        detailContent.innerHTML = `
            <b>Oficina:</b> ${item.nombre}<br>
            <b>Nacionalidad:</b> ${item.nacionalidad}<br>
            <b>Sexo:</b> ${item.sexo}<br>
            <b>Edad:</b> ${item.edad}<br>
            <b>Trámite:</b> ${item.tramite}<br>
            <b>Total registros:</b> ${item.outliers * 10}<br>
            <b>Outliers:</b> ${item.outliers}<br>
            <b>Fechas:</b> ${new Date().toLocaleDateString()}
        `;
    }
    
    const detailPopup = document.getElementById('detailPopup');
    if (detailPopup) {
        detailPopup.style.display = "block";
    }
}

// Cerrar detalle
function closeDetail() {
    const detailPopup = document.getElementById('detailPopup');
    if (detailPopup) {
        detailPopup.style.display = "none";
    }
    paused = false;
}

// Iniciar scroll
function startScroll() {
    const scrollContent = document.getElementById('scrollContent');
    if (!scrollContent) return;
    
    const loop = () => {
        if (!paused) {
            scrollY += speed;
            const resetAt = scrollContent.scrollHeight / 2;
            if (scrollY >= resetAt) scrollY = 0;
            scrollContent.style.transform = `translateY(-${scrollY}px)`;
        }
        requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
}

// Iniciar animación de scroll
function startScrollAnimation() {
    // Crear elementos necesarios para la animación
    const popup = document.createElement('div');
    popup.id = 'popup';
    popup.style.cssText = `
        position: fixed;
        top: 20px;
        left: 20px;
        width: 300px;
        height: 200px;
        background: rgba(0,0,0,0.8);
        color: white;
        padding: 10px;
        border-radius: 8px;
        z-index: 1000;
        overflow: hidden;
    `;
    
    const scrollContent = document.createElement('div');
    scrollContent.id = 'scrollContent';
    scrollContent.style.cssText = `
        height: 100%;
        overflow: hidden;
    `;
    
    popup.appendChild(scrollContent);
    document.body.appendChild(popup);
    
    // Crear popup de detalle
    const detailPopup = document.createElement('div');
    detailPopup.id = 'detailPopup';
    detailPopup.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 400px;
        height: 300px;
        background: rgba(0,0,0,0.9);
        color: white;
        padding: 20px;
        border-radius: 8px;
        z-index: 1001;
        display: none;
    `;
    
    const closeBtn = document.createElement('div');
    closeBtn.className = 'close-btn';
    closeBtn.innerHTML = '✖';
    closeBtn.style.cssText = `
        position: absolute;
        top: 10px;
        right: 15px;
        cursor: pointer;
        font-size: 20px;
    `;
    closeBtn.onclick = closeDetail;
    
    const detailContent = document.createElement('div');
    detailContent.id = 'detailContent';
    detailContent.className = 'detail-text';
    
    detailPopup.appendChild(closeBtn);
    detailPopup.appendChild(detailContent);
    document.body.appendChild(detailPopup);
}

// Inicializar gráficos
function initCharts() {
    initAlertChart();
    initHistoricChart();
}

// Gráfico de alertas
function initAlertChart() {
    const ctx = document.getElementById('alertChart');
    if (!ctx) return;
    
    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Alta', 'Media', 'Baja'],
            datasets: [{
                data: [2, 2, 1],
                backgroundColor: ['#f44336', '#ff9800', '#ffeb3b'],
                borderWidth: 2,
                borderColor: '#1e1e1e'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#e0e0e0'
                    }
                }
            }
        }
    });
}

// Gráfico histórico
function initHistoricChart() {
    const ctx = document.getElementById('historicChart');
    if (!ctx) return;
    
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'],
            datasets: [{
                label: 'Alertas',
                data: [12, 19, 3, 5, 2, 3],
                borderColor: '#2196f3',
                backgroundColor: 'rgba(33, 150, 243, 0.1)',
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#e0e0e0'
                    }
                }
            },
            scales: {
                y: {
                    ticks: {
                        color: '#e0e0e0'
                    },
                    grid: {
                        color: '#333'
                    }
                },
                x: {
                    ticks: {
                        color: '#e0e0e0'
                    },
                    grid: {
                        color: '#333'
                    }
                }
            }
        }
    });
}

// Inicializar widgets
function initWidgets() {
    // Configurar Chart.js globalmente
    Chart.defaults.font.family = "'Arial', sans-serif";
    Chart.defaults.font.size = 18;
    Chart.defaults.color = "#E0E0E0";
    
    // Inicializar controles de alertas
    initAlertControls();
}

// Inicializar controles de alertas
function initAlertControls() {
    // Event listeners para los switches de alertas
    document.getElementById("toggleYellowAlert").addEventListener("change", updateAlertVisibility);
    document.getElementById("toggleOrangeAlert").addEventListener("change", updateAlertVisibility);
    document.getElementById("toggleRedAlert").addEventListener("change", updateAlertVisibility);
}

// Controlar la visibilidad de las alertas
function updateAlertVisibility() {
    const toggleYellow = document.getElementById("toggleYellowAlert").checked;
    const toggleOrange = document.getElementById("toggleOrangeAlert").checked;
    const toggleRed = document.getElementById("toggleRedAlert").checked;

    Object.keys(alerts).forEach(color => {
        const visible = {
            yellow: toggleYellow,
            orange: toggleOrange,
            red: toggleRed
        }[color];

        alerts[color].forEach(alertGroup => {
            alertGroup.forEach(circle => {
                circle.visible = visible;
            });
        });
    });
}

// Funciones de widgets
function toggleSearchForm() {
    const searchContainer = document.getElementById('searchContainer');
    searchContainer.style.display = searchContainer.style.display === 'none' ? 'block' : 'none';
}

function toggleLayers() {
    const layersContainer = document.getElementById('layersContainer');
    layersContainer.style.display = layersContainer.style.display === 'none' ? 'block' : 'none';
}

function toggleQuery() {
    const queryContainer = document.getElementById('queryContainer');
    queryContainer.style.display = queryContainer.style.display === 'none' ? 'block' : 'none';
}

function searchLocation() {
    const searchInput = document.getElementById('searchInput');
    const location = searchInput.value;
    
    if (location && mapView) {
        // Simular búsqueda de ubicación
        console.log(`Buscando: ${location}`);
        // Aquí se implementaría la lógica de búsqueda real
    }
}

function executeQuery() {
    const bufferNum = document.getElementById('bufferNum').value;
    const geometryType = document.querySelector('input[name="geometry"]:checked').value;
    
    console.log(`Ejecutando consulta: ${geometryType} con buffer ${bufferNum}m`);
    // Aquí se implementaría la lógica de consulta espacial
}

// Funciones globales para el HTML
window.showDetail = showDetail;
window.closeDetail = closeDetail;
window.toggleSearchForm = toggleSearchForm;
window.toggleLayers = toggleLayers;
window.toggleQuery = toggleQuery;
window.searchLocation = searchLocation;
window.executeQuery = executeQuery;
