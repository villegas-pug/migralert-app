// Dashboard WebAlertas - Replicación Completa del Mapa Original
// Variables globales
let map, view;
let geojsonLayer, depLayer, puntosGroup;
let alerts = { yellow: [], orange: [], red: [] };
let animationInterval;
let growing = true;
let data = [], paused = false;
let scrollY = 0;
const speed = 0.3;

// URLs de datos reales
const geojsonUrl = "/static/templates/webalertas/Sim_PtosControl.geojson";
const seriesUrl = "seriestram.csv";
const resseriesUrl = "resseriestram.csv";
const resstatUrl = "resstattram.csv";
let resseriesData = [];
let seriesData = [];
let resstatData = [];

// Datos de ejemplo realistas basados en el original
const sampleData = [
    { sNombre: "Puesto Tumbes", sIdPaisNacionalidad: "Venezuela", etareo: "25-35", sSexo: "Masculino", TipoTramiteDescripcion: "Residencia", TotReg: 150, TotOutlier: 5, Fechas: "2024-01-15", sIdDependencia: "TUM001" },
    { sNombre: "Puesto Piura", sIdPaisNacionalidad: "Colombia", etareo: "18-25", sSexo: "Femenino", TipoTramiteDescripcion: "Turismo", TotReg: 89, TotOutlier: 3, Fechas: "2024-01-14", sIdDependencia: "PIU001" },
    { sNombre: "Puesto Lima", sIdPaisNacionalidad: "Ecuador", etareo: "35-45", sSexo: "Masculino", TipoTramiteDescripcion: "Trabajo", TotReg: 45, TotOutlier: 1, Fechas: "2024-01-13", sIdDependencia: "LIM001" },
    { sNombre: "Puesto Arequipa", sIdPaisNacionalidad: "Venezuela", etareo: "25-35", sSexo: "Femenino", TipoTramiteDescripcion: "Residencia", TotReg: 120, TotOutlier: 4, Fechas: "2024-01-12", sIdDependencia: "ARE001" },
    { sNombre: "Puesto Cusco", sIdPaisNacionalidad: "Colombia", etareo: "18-25", sSexo: "Masculino", TipoTramiteDescripcion: "Turismo", TotReg: 78, TotOutlier: 2, Fechas: "2024-01-11", sIdDependencia: "CUS001" },
    { sNombre: "Puesto Tacna", sIdPaisNacionalidad: "Chile", etareo: "25-35", sSexo: "Femenino", TipoTramiteDescripcion: "Comercio", TotReg: 95, TotOutlier: 6, Fechas: "2024-01-10", sIdDependencia: "TAC001" },
    { sNombre: "Puesto Iquitos", sIdPaisNacionalidad: "Brasil", etareo: "18-25", sSexo: "Masculino", TipoTramiteDescripcion: "Turismo", TotReg: 67, TotOutlier: 3, Fechas: "2024-01-09", sIdDependencia: "IQU001" }
];

// Configuración de tipos de puntos
const tipos = {
    "AAC": { color: "brown", symbol: "rectangule" },
    "PVM": { color: "red", symbol: "parallelogram" },
    "CEBAF": { color: "blue", symbol: "diamond" },
    "PCF": { color: "orange", symbol: "triangle" },
    "PCM": { color: "green", symbol: "square" },
    "JZ": { color: "purple", symbol: "circle" }
};

// Coordenadas aproximadas de los puestos
const coordenadasPuestos = {
    "TUM001": [-80.4529, -3.5568],
    "PIU001": [-80.6328, -5.1945],
    "LIM001": [-77.0428, -12.0464],
    "ARE001": [-71.5375, -16.4090],
    "CUS001": [-71.9675, -13.5319],
    "TAC001": [-70.2463, -18.0066],
    "IQU001": [-73.2538, -3.7491]
};

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    initMap();
    initRightPanel();
    initCharts();
    initWidgets();
    loadData();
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
    ], function(Map, MapView, GeoJSONLayer, FeatureLayer, Graphic, GraphicsLayer, geometryEngine, SimpleFillSymbol, SimpleMarkerSymbol, SimpleLineSymbol, Color, PopupTemplate, CustomContent, LayerList, Expand, SimpleRenderer, SizeVariable, HeatmapRenderer, MapImageLayer, GroupLayer, ClassBreaksRenderer, BasemapGallery, Basemap) {
        
        // Crear mapa base oscuro
        const darkGray = Basemap.fromId("dark-gray-vector");
        
        // Crear capa de departamentos
        const renderer1 = new SimpleRenderer({
            symbol: {
                type: "simple-fill",
                style: "none",
                outline: {
                    color: "green",
                    width: 2
                }
            }
        });

        depLayer = new GeoJSONLayer({
            url: "Departamentos.geojson",
            title: "Regiones",
            outFields: ["*"],
            renderer: renderer1
        });

        // Crear capa principal de puntos de control
        geojsonLayer = new GeoJSONLayer({
            url: geojsonUrl,
            spatialReference: { wkid: 3857 },
            listMode: "hide",
            title: "Ptos Monitoreo",
            outFields: ["*"],
            renderer: {
                type: "simple",
                symbol: {
                    type: "simple-marker",
                    color: "rgba(0, 0, 255, 0.05)",
                    size: 6,
                    outline: {
                        color: "rgba(0, 0, 255, 0.1)",
                        width: 0.5
                    }
                }
            }
        });

        // Agregar manejo de errores para la capa
        geojsonLayer.when(() => {
            console.log("Capa de puntos de monitoreo cargada correctamente");
        }, (error) => {
            console.error("Error cargando capa de puntos de monitoreo:", error);
        });

        // Crear subcapas por tipo
        const subcapas = Object.entries(tipos).map(([tipo, config]) => {
            const isCustomSymbol = config.symbol === "rectangule" || config.symbol === "parallelogram";
            
            const symbol = isCustomSymbol
                ? {
                    type: "picture-marker",
                    url: getSvgDataUrl(config.symbol, config.color),
                    width: "12px",
                    height: "12px"
                }
                : {
                    type: "simple-marker",
                    style: config.symbol,
                    color: config.color,
                    size: 8
                };

            const subcapa = new GeoJSONLayer({
                url: geojsonUrl,
                title: tipo,
                definitionExpression: `Tipo = '${tipo}'`,
                renderer: {
                    type: "simple",
                    symbol: symbol
                },
                popupTemplate: null
            });

            // Agregar manejo de errores para cada subcapa
            subcapa.when(() => {
                console.log(`Subcapa ${tipo} cargada correctamente`);
            }, (error) => {
                console.error(`Error cargando subcapa ${tipo}:`, error);
            });

            return subcapa;
        });

        puntosGroup = new GroupLayer({
            title: "Puntos de Monitoreo",
            layers: subcapas,
            visible: true
        });

        // Agregar manejo de errores para el grupo de capas
        puntosGroup.when(() => {
            console.log("Grupo de capas 'Puntos de Monitoreo' cargado correctamente");
        }, (error) => {
            console.error("Error cargando grupo de capas 'Puntos de Monitoreo':", error);
        });

        // Crear mapa
        map = new Map({
            basemap: darkGray,
            layers: [depLayer, geojsonLayer, puntosGroup]
        });

        // Crear vista del mapa
        view = new MapView({
            container: "viewDiv",
            map: map,
            center: [-71, -10],
            zoom: 5,
            popup: {
                dockEnabled: true,
                dockOptions: {
                    buttonEnabled: false,
                    breakpoint: false
                }
            }
        });

        // Crear capa de alertas animadas
        // Cargar datos reales de puestos de control y crear alertas
        loadRealControlPointsData().then(() => {
            createAnimatedAlertLayer();
        });

        // Agregar widgets
        const layerList = new LayerList({
            view: view
        });

        // Crear contenedor específico para el widget de capas
        const layerWidgetContainer = document.createElement("div");
        layerWidgetContainer.id = "layerWidgetContainer";
        layerWidgetContainer.style.position = "absolute";
        layerWidgetContainer.style.top = "10px";
        layerWidgetContainer.style.right = "10px";
        layerWidgetContainer.style.zIndex = "1000";
        layerWidgetContainer.style.width = "auto";
        layerWidgetContainer.style.height = "auto";

        const expand = new Expand({
            view: view,
            content: layerList,
            expandIconClass: "esri-icon-layer-list",
            expandTooltip: "Lista de capas",
            container: layerWidgetContainer
        });

        // Agregar el contenedor al mapa
        document.getElementById("viewDiv").appendChild(layerWidgetContainer);

        // Función para forzar el posicionamiento correcto del dropdown
        function forceDropdownPosition() {
            setTimeout(() => {
                const expandContent = layerWidgetContainer.querySelector('.esri-expand__content');
                if (expandContent) {
                    expandContent.style.position = 'absolute';
                    expandContent.style.top = '100%';
                    expandContent.style.right = '0';
                    expandContent.style.left = 'auto';
                    expandContent.style.bottom = 'auto';
                    expandContent.style.transform = 'none';
                    expandContent.style.marginTop = '5px';
                    expandContent.style.zIndex = '1001';
                }
            }, 100);
        }

        // Escuchar cuando el widget se expande
        expand.watch("expanded", (expanded) => {
            if (expanded) {
                forceDropdownPosition();
                // También corregir después de un pequeño delay
                setTimeout(forceDropdownPosition, 200);
            }
        });

        // Observador de mutaciones para corregir el posicionamiento automáticamente
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.type === 'childList') {
                    const expandContent = layerWidgetContainer.querySelector('.esri-expand__content');
                    if (expandContent) {
                        forceDropdownPosition();
                    }
                }
            });
        });

        // Observar cambios en el contenedor del widget
        observer.observe(layerWidgetContainer, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['style', 'class']
        });

        // Función para ajustar la posición del widget cuando cambia el sidebar
        function adjustLayerWidgetPosition() {
            const sidebar = document.getElementById('sidebar');
            const layerWidget = document.getElementById('layerWidgetContainer');
            
            if (layerWidget && sidebar) {
                if (sidebar.classList.contains('collapsed')) {
                    layerWidget.style.right = '10px';
                } else {
                    layerWidget.style.right = '10px';
                }
            }
        }

        // Escuchar cambios en el sidebar
        const sidebarObserver = new MutationObserver(adjustLayerWidgetPosition);
        const sidebar = document.getElementById('sidebar');
        if (sidebar) {
            sidebarObserver.observe(sidebar, { 
                attributes: true, 
                attributeFilter: ['class'] 
            });
        }


        // Eventos del mapa
        view.when(() => {
            console.log("Mapa cargado correctamente");
            startMapAnimations();
        });

        // Tooltip dinámico
        const tooltip = document.createElement("div");
        tooltip.className = "tooltip";
        tooltip.style.cssText = `
            position: absolute;
            background: rgba(0,0,0,0.8);
            color: white;
            padding: 5px 10px;
            border-radius: 4px;
            font-size: 12px;
            pointer-events: none;
            z-index: 1000;
            display: none;
        `;
        document.body.appendChild(tooltip);

        view.on("pointer-move", function(event) {
            view.hitTest(event).then(function(response) {
                const result = response.results.find(
                    r => r.graphic && r.graphic.layer === geojsonLayer
                );
                if (result) {
                    const nombre = result.graphic.getAttribute("sNombre");
                    if (nombre) {
                        tooltip.style.display = "block";
                        tooltip.style.left = event.x + 10 + "px";
                        tooltip.style.top = event.y + 10 + "px";
                        tooltip.innerHTML = nombre;
                    }
                } else {
                    tooltip.style.display = "none";
                }
            });
        });

        // Evento click en el mapa
        view.on("click", async (event) => {
            view.hitTest(event).then((response) => {
                const geojsonHit = response.results.find(
                    result => result.graphic?.layer === geojsonLayer
                );

                if (geojsonHit) {
                    const feature = geojsonHit.graphic;
                    const attributes = feature.attributes;
                    updateInfoPanel(attributes);
                    updateDashboard(attributes);

                    // Mostrar automáticamente tab1
                    const tab1Button = document.querySelector('[data-tab="tab1"]');
                    if (tab1Button) {
                        tab1Button.click();
                    }
                }
            });
        });
    });
}

// Función para verificar la carga de archivos GeoJSON
async function testGeoJSONLoad() {
    try {
        console.log("Probando carga de archivo GeoJSON...");
        const response = await fetch('/static/templates/webalertas/Sim_PtosControl.geojson');
        console.log("Respuesta del servidor:", response.status, response.statusText);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log("Archivo GeoJSON cargado correctamente:", data.features.length, "features encontradas");
        return true;
    } catch (error) {
        console.error("Error al cargar archivo GeoJSON:", error);
        return false;
    }
}

// Función para cargar datos reales de puestos de control
async function loadRealControlPointsData() {
    try {
        // Verificar primero que el archivo se puede cargar
        const canLoad = await testGeoJSONLoad();
        if (!canLoad) {
            throw new Error("No se puede cargar el archivo GeoJSON");
        }

        // Cargar puestos de control oficiales
        const response = await fetch('/static/templates/webalertas/Sim_PtosControl.geojson');
        const data = await response.json();
        
        // Cargar puntos de paso irregulares
        const irregularResponse = await fetch('/static/templates/webalertas/puntos_paso_migratorios_irregulares_peru.geojson');
        const irregularData = await irregularResponse.json();
        
        // Procesar puestos de control oficiales
        const officialPoints = data.features.map(feature => ({
            sIdDependencia: feature.properties.sIdDependencia,
            sNombre: feature.properties.sNombre,
            sIdPaisNacionalidad: feature.properties.sIdPaisNacionalidad || "PER",
            etareo: feature.properties.etareo || "Adulto",
            sSexo: feature.properties.sSexo || "Masculino",
            TipoTramiteDescripcion: feature.properties.cTipoDependencia || "Control Migratorio",
            TotReg: feature.properties.TotReg || 0,
            TotOutlier: feature.properties.TotOutlier || 0,
            Fechas: feature.properties.Fechas || "2024-01-01",
            coordenadas: [feature.geometry.coordinates[0], feature.geometry.coordinates[1]],
            tipo: feature.properties.Tipo,
            direccion: feature.properties.sDireccion,
            telefono: feature.properties.sTelefono,
            activo: feature.properties.bActivo,
            jefatura: feature.properties.DescJZ,
            sigla: feature.properties.sSigla,
            isOfficial: true
        }));
        
        // Procesar puntos irregulares
        const irregularPoints = irregularData.features.map(feature => ({
            sIdDependencia: `IRR${Math.random().toString(36).substr(2, 5).toUpperCase()}`,
            sNombre: feature.properties.nombre,
            sIdPaisNacionalidad: "IRR",
            etareo: "Adulto",
            sSexo: "Mixto",
            TipoTramiteDescripcion: "Paso Irregular",
            TotReg: 0,
            TotOutlier: 0,
            Fechas: "2024-01-01",
            coordenadas: [feature.geometry.coordinates[0], feature.geometry.coordinates[1]],
            tipo: feature.properties.tipo,
            direccion: feature.properties.descripcion,
            telefono: 'N/A',
            activo: true,
            jefatura: 'Punto Irregular',
            sigla: 'IRR',
            riesgo: feature.properties.riesgo,
            frontera: feature.properties.frontera,
            isOfficial: false
        }));
        
        // Combinar todos los puntos
        const allPoints = [...officialPoints, ...irregularPoints];
        
        console.log(`Cargados ${officialPoints.length} puestos oficiales y ${irregularPoints.length} puntos irregulares`);
        
        // Actualizar coordenadasPuestos con datos reales
        allPoints.forEach(point => {
            coordenadasPuestos[point.sIdDependencia] = point.coordenadas;
        });
        
        // Actualizar sampleData con datos reales
        sampleData.length = 0;
        sampleData.push(...allPoints);
        
        return allPoints;
        
    } catch (error) {
        console.error('Error cargando datos de puestos de control:', error);
        return null;
    }
}

// Crear capa de alertas animadas
function createAnimatedAlertLayer() {
    const graphicsLayer = new GraphicsLayer({ 
        listMode: "hide"
    });

    // Crear alertas basadas en datos reales
    sampleData.forEach(item => {
        const color = getAlertColor(item.TotOutlier);
        if (color && coordenadasPuestos[item.sIdDependencia]) {
            const [lon, lat] = coordenadasPuestos[item.sIdDependencia];
            const circles = [];
            
            for (let i = 0; i < 3; i++) {
                const circle = new Graphic({
                    geometry: {
                        type: "point",
                        longitude: lon,
                        latitude: lat
                    },
                    symbol: {
                        type: "simple-marker",
                        color: color,
                        size: `${10 + i * 10}px`,
                        outline: { color: "black", width: 2 }
                    },
                    visible: true,
                    attributes: item
                });
                circles.push(circle);
                graphicsLayer.add(circle);
            }
            alerts[color].push(circles);
        }
    });

    map.layers.add(graphicsLayer);
    startAnimation();
}

// Obtener color según outliers
function getAlertColor(TotOutlier) {
    if (TotOutlier < 3 && TotOutlier > 0) return "yellow";
    if (TotOutlier < 4 && TotOutlier > 2) return "orange";
    if (TotOutlier > 3) return "red";
    return null;
}

// Función para iniciar animación
function startAnimation() {
    let currentSize = 5;
    animationInterval = setInterval(() => {
        if (growing) {
            currentSize += 2;
            if (currentSize >= 20) growing = false;
        } else {
            currentSize -= 2;
            if (currentSize <= 5) growing = true;
        }
        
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
    }, 50);
}

// Función para detener animación
function stopAnimation() {
    clearInterval(animationInterval);
}

// Generar SVG data URL
function getSvgDataUrl(shape, color) {
    let svg = "";
    if (shape === "rectangule") {
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17">
            <rect x="2.8" y="5.6" width="11.2" height="5.6" fill="${color}" />
        </svg>`;
    } else if (shape === "parallelogram") {
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17">
            <polygon points="2.8,0 16.8,0 14,14 0,14" fill="${color}" />
        </svg>`;
    } else if (shape === "diamond") {
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17">
            <polygon points="7,0 14,7 7,14 0,7" fill="${color}" />
        </svg>`;
    } else if (shape === "triangle") {
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17">
            <polygon points="7,0 14,14 0,14" fill="${color}" />
        </svg>`;
    } else if (shape === "square") {
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17">
            <rect width="14" height="14" fill="${color}" />
        </svg>`;
    } else if (shape === "circle") {
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17">
            <circle cx="8.5" cy="8.5" r="7" fill="${color}" />
        </svg>`;
    }
    return "data:image/svg+xml;base64," + btoa(svg);
}

// Actualizar panel de información
function updateInfoPanel(feature) {
    const detailsTab = document.getElementById('details-tab');
    if (!detailsTab) return;
    
    detailsTab.innerHTML = `
        <h5>${feature.sNombre || 'Sin nombre'}</h5>
        <div class="detail-item">
            <strong>Nacionalidad:</strong> ${feature.sIdPaisNacionalidad || 'N/A'}
        </div>
        <div class="detail-item">
            <strong>Sexo:</strong> ${feature.sSexo || 'N/A'}
        </div>
        <div class="detail-item">
            <strong>Edad:</strong> ${feature.etareo || 'N/A'}
        </div>
        <div class="detail-item">
            <strong>Trámite:</strong> ${feature.TipoTramiteDescripcion || 'N/A'}
        </div>
        <div class="detail-item">
            <strong>Total Registros:</strong> ${feature.TotReg || 0}
        </div>
        <div class="detail-item">
            <strong>Outliers:</strong> ${feature.TotOutlier || 0}
        </div>
        <div class="detail-item">
            <strong>Fechas:</strong> ${feature.Fechas || 'N/A'}
        </div>
    `;
    
    switchTab('details');
}

// Cambiar pestañas
function switchTab(tabName) {
    document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    const button = document.querySelector(`[data-tab="${tabName}"]`);
    const content = document.getElementById(`${tabName}-tab`);
    
    if (button) button.classList.add('active');
    if (content) content.classList.add('active');
}



// Obtener clase de alerta
function getAlertClass(outliers) {
    if (outliers <= 3) return "low";
    if (outliers <= 5) return "medium";
    return "high";
}

// Cargar datos
function loadData() {
    data = sampleData.map(item => ({
        sNombre: item.sNombre,
        sIdPaisNacionalidad: item.sIdPaisNacionalidad,
        etareo: item.etareo,
        sSexo: item.sSexo,
        TipoTramiteDescripcion: item.TipoTramiteDescripcion,
        TotReg: item.TotReg,
        TotOutlier: item.TotOutlier,
        Fechas: item.Fechas
    }));
    
    renderList();
}

// Renderizar lista con scroll
function renderList() {
    const scrollContent = document.getElementById('scrollContent');
    if (!scrollContent) return;
    
    scrollContent.innerHTML = "";
    
    for (let i = 0; i < 2; i++) {
        data.forEach((item, index) => {
            const div = document.createElement("div");
            const alertClass = getAlertClass(item.TotOutlier);
            div.className = `news-item ${alertClass}`;
            div.innerHTML = `<a onclick="showDetail(${index})">🗂️ ${item.TipoTramiteDescripcion} – ${item.sNombre} (${item.TotOutlier} outliers)</a>`;
            scrollContent.appendChild(div);
        });
    }
    
    showPopup();
    startScroll();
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

// Mostrar detalle
function showDetail(index) {
    const item = data[index % data.length];
    paused = true;
    
    const detailContent = document.getElementById('detailContent');
    if (detailContent) {
        detailContent.innerHTML = `
            <b>Oficina:</b> ${item.sNombre}<br>
            <b>Nacionalidad:</b> ${item.sIdPaisNacionalidad}<br>
            <b>Sexo:</b> ${item.sSexo}<br>
            <b>Edad:</b> ${item.etareo}<br>
            <b>Trámite:</b> ${item.TipoTramiteDescripcion}<br>
            <b>Total registros:</b> ${item.TotReg}<br>
            <b>Outliers:</b> ${item.TotOutlier}<br>
            <b>Fechas:</b> ${item.Fechas}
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


// Inicializar widgets
function initWidgets() {
    initAlertControls();
}

// Inicializar controles de alertas
function initAlertControls() {
    const toggleYellow = document.getElementById("toggleYellowAlert");
    const toggleOrange = document.getElementById("toggleOrangeAlert");
    const toggleRed = document.getElementById("toggleRedAlert");
    
    if (toggleYellow) toggleYellow.addEventListener("change", updateAlertVisibility);
    if (toggleOrange) toggleOrange.addEventListener("change", updateAlertVisibility);
    if (toggleRed) toggleRed.addEventListener("change", updateAlertVisibility);
}

// Controlar visibilidad de alertas
function updateAlertVisibility() {
    const toggleYellow = document.getElementById("toggleYellowAlert")?.checked || true;
    const toggleOrange = document.getElementById("toggleOrangeAlert")?.checked || true;
    const toggleRed = document.getElementById("toggleRedAlert")?.checked || true;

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

// Actualizar dashboard
function updateDashboard(feature) {
    const id = feature.sIdDependencia || feature.__OBJECTID;
    const groupedData = sampleData.filter(row => row.sIdDependencia === id);
    
    if (groupedData.length === 0) {
        console.warn("No hay datos disponibles para este punto.");
        return;
    }
    
    // Aquí se implementarían los gráficos específicos del dashboard
    console.log("Actualizando dashboard para:", feature.sNombre);
}

// Funciones de widgets
function toggleSearchForm() {
    const searchContainer = document.getElementById('searchContainer');
    if (searchContainer) {
        searchContainer.style.display = searchContainer.style.display === 'none' ? 'block' : 'none';
    }
}

function toggleLayers() {
    const layersContainer = document.getElementById('layersContainer');
    if (layersContainer) {
        layersContainer.style.display = layersContainer.style.display === 'none' ? 'block' : 'none';
    }
}

function toggleQuery() {
    const queryContainer = document.getElementById('queryContainer');
    if (queryContainer) {
        queryContainer.style.display = queryContainer.style.display === 'none' ? 'block' : 'none';
    }
}

function searchLocation() {
    const searchInput = document.getElementById('searchInput');
    const location = searchInput?.value;
    
    if (location && view) {
        console.log(`Buscando: ${location}`);
        // Implementar búsqueda real
    }
}

function executeQuery() {
    const bufferNum = document.getElementById('bufferNum')?.value;
    const geometryType = document.querySelector('input[name="geometry"]:checked')?.value;
    
    console.log(`Ejecutando consulta: ${geometryType} con buffer ${bufferNum}m`);
    // Implementar consulta espacial
}

// Iniciar animación de scroll
function startScrollAnimation() {
    // Crear elementos necesarios para la animación
    const popup = document.createElement('div');
    popup.id = 'popup';
    popup.style.cssText = `
        position: fixed;
        bottom: 80px;
        right: 20px;
        width: 300px;
        height: 200px;
        background: rgba(0,0,0,0.8);
        color: white;
        padding: 10px;
        border-radius: 8px;
        z-index: 999;
        overflow: hidden;
    `;
    
    const scrollContent = document.createElement('div');
    scrollContent.id = 'scrollContent';
    scrollContent.style.cssText = `
        height: calc(100% - 60px);
        overflow: hidden;
    `;
    
    // Título del popup
    const title = document.createElement('div');
    title.innerHTML = '📰 Alertas en Tiempo Real';
    title.style.cssText = `
        font-weight: bold;
        margin-bottom: 10px;
        font-size: 14px;
        color: #ffeb3b;
        text-align: center;
        border-bottom: 1px solid rgba(255,255,255,0.2);
        padding-bottom: 8px;
    `;
    
    // Botón para cerrar el popup
    const closeButton = document.createElement('button');
    closeButton.innerHTML = '✖';
    closeButton.style.cssText = `
        position: absolute;
        top: 5px;
        right: 5px;
        background: none;
        border: none;
        color: white;
        font-size: 16px;
        cursor: pointer;
        padding: 5px;
        border-radius: 3px;
    `;
    closeButton.onclick = hidePopup;
    
    popup.appendChild(closeButton);
    popup.appendChild(title);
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

// Iniciar animaciones del mapa
function startMapAnimations() {
    console.log("Animaciones del mapa iniciadas");
}

// Función de búsqueda de ciudades
function buscarCiudad() {
    const queryInput = document.getElementById("queryInput");
    const query = queryInput?.value.toLowerCase();
    
    if (!query) return;
    
    // Simular búsqueda en los datos
    const foundCities = sampleData.filter(item => 
        item.sNombre.toLowerCase().includes(query)
    );
    
    const resultTable = document.getElementById("resultTable");
    const tbody = resultTable?.getElementsByTagName("tbody")[0];
    
    if (!tbody) return;
    
    tbody.innerHTML = "";
    
    if (foundCities.length > 0) {
        foundCities.forEach(item => {
            const row = tbody.insertRow();
            const cell1 = row.insertCell(0);
            const cell2 = row.insertCell(1);
            
            cell1.innerHTML = item.sNombre;
            cell2.innerHTML = item.TotReg;
            
            row.onclick = function() {
                // Remover selección anterior
                document.querySelectorAll("#resultTable tbody tr").forEach(r => r.classList.remove("selected"));
                row.classList.add("selected");
                
                // Centrar mapa en la ubicación
                if (view && coordenadasPuestos[item.sIdDependencia]) {
                    const [lon, lat] = coordenadasPuestos[item.sIdDependencia];
                    view.goTo({
                        center: [lon, lat],
                        zoom: 10
                    });
                }
            };
        });
    }
}

// Función homeButton eliminada - ya no es necesaria

// Inicializar header
function initHeader() {
    const headerSidebarToggle = document.getElementById('headerSidebarToggle');
    const sidebar = document.getElementById('sidebar');
    
    // Toggle sidebar desde header
    if (headerSidebarToggle) {
        headerSidebarToggle.addEventListener('click', function() {
            sidebar.classList.toggle('collapsed');
            adjustMapContainer();
            adjustPopupPosition();
        });
    }
}

// Ajustar contenedor del mapa según el estado del sidebar
function adjustMapContainer() {
    const mapContainer = document.querySelector('.map-container');
    const sidebar = document.getElementById('sidebar');
    
    if (mapContainer && sidebar) {
        if (sidebar.classList.contains('collapsed')) {
            mapContainer.style.left = '0';
            mapContainer.style.margin = '0';
            mapContainer.style.borderRadius = '0';
            mapContainer.style.border = 'none';
        } else {
            mapContainer.style.left = 'var(--sidebar-width)';
            mapContainer.style.margin = '2px';
            mapContainer.style.borderRadius = '4px';
            mapContainer.style.border = '1px solid rgba(0, 121, 193, 0.1)';
        }
    }
}

// Ajustar posición del popup según el estado del panel inferior
function adjustPopupPosition() {
    const popup = document.getElementById('popup');
    const bottomPanel = document.getElementById('bottomPanel');
    
    if (popup && bottomPanel) {
        if (bottomPanel.classList.contains('expanded')) {
            popup.style.bottom = '420px';
        } else {
            popup.style.bottom = '80px';
        }
    }
}

// Ocultar popup cuando sea necesario
function hidePopup() {
    const popup = document.getElementById('popup');
    if (popup) {
        popup.style.display = 'none';
    }
}

// Mostrar popup cuando sea necesario
function showPopup() {
    const popup = document.getElementById('popup');
    if (popup) {
        popup.style.display = 'block';
        adjustPopupPosition();
    }
}

// Inicializar sidebar
function initSidebar() {
    const sidebar = document.getElementById('sidebar');
    const wolfButton = document.getElementById('wolfButton');
    const colorButtons = document.querySelectorAll('.color-button');
    
    // Wolf button functionality
    if (wolfButton) {
        wolfButton.addEventListener('click', function() {
            this.classList.toggle('active');
            // Aquí se puede agregar lógica adicional para el botón lobo
        });
    }
    
    // Color buttons functionality
    colorButtons.forEach(button => {
        button.addEventListener('click', function() {
            // Remover active de otros botones
            colorButtons.forEach(btn => btn.classList.remove('active'));
            // Activar el botón clickeado
            this.classList.add('active');
            
            const level = this.getAttribute('data-level');
            updateAlertVisibilityByLevel(level);
        });
    });
    
    // Inicializar todos los botones como activos
    colorButtons.forEach(button => button.classList.add('active'));
}

// Inicializar panel inferior
function initBottomPanel() {
    const bottomPanel = document.getElementById('bottomPanel');
    const panelToggle = document.getElementById('panelToggle');
    const panelHeader = document.getElementById('panelHeader');
    
    console.log('Inicializando panel inferior:', { bottomPanel, panelToggle, panelHeader });
    
    if (!bottomPanel || !panelToggle) {
        console.error('Elementos del panel inferior no encontrados');
        return;
    }
    
    // Función para toggle del panel
    function togglePanel() {
        const isExpanded = bottomPanel.classList.contains('expanded');
        console.log('Toggle panel - Estado actual:', isExpanded);
        
        if (isExpanded) {
            bottomPanel.classList.remove('expanded');
            panelToggle.querySelector('i').className = 'fas fa-chevron-up';
        } else {
            bottomPanel.classList.add('expanded');
            panelToggle.querySelector('i').className = 'fas fa-chevron-down';
        }
        
        console.log('Estado después del toggle:', bottomPanel.classList.contains('expanded'));
        adjustPopupPosition();
    }
    
    // Event listeners
    panelToggle.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        togglePanel();
    });
    
    if (panelHeader) {
        panelHeader.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            togglePanel();
        });
    }
    
    // Inicializar como colapsado
    bottomPanel.classList.remove('expanded');
    panelToggle.querySelector('i').className = 'fas fa-chevron-up';
    
    console.log('Panel inferior inicializado correctamente');
}

// Actualizar visibilidad de alertas por nivel
function updateAlertVisibilityByLevel(level) {
    const toggleYellow = document.getElementById("toggleYellowAlert");
    const toggleOrange = document.getElementById("toggleOrangeAlert");
    const toggleRed = document.getElementById("toggleRedAlert");
    
    if (level === 'yellow') {
        if (toggleYellow) toggleYellow.checked = !toggleYellow.checked;
    } else if (level === 'orange') {
        if (toggleOrange) toggleOrange.checked = !toggleOrange.checked;
    } else if (level === 'red') {
        if (toggleRed) toggleRed.checked = !toggleRed.checked;
    }
    
    updateAlertVisibility();
}

// Actualizar estadísticas del sidebar
function updateSidebarStats() {
    const totalAlertas = sampleData.length;
    const altoRiesgo = sampleData.filter(item => item.TotOutlier >= 4).length;
    const medioRiesgo = sampleData.filter(item => item.TotOutlier >= 2 && item.TotOutlier <= 3).length;
    const bajoRiesgo = sampleData.filter(item => item.TotOutlier === 1).length;
    
    document.getElementById('totalAlertas').textContent = totalAlertas;
    document.getElementById('altoRiesgo').textContent = altoRiesgo;
    document.getElementById('medioRiesgo').textContent = medioRiesgo;
    document.getElementById('bajoRiesgo').textContent = bajoRiesgo;
}

// Actualizar indicadores del panel inferior
function updateBottomPanelIndicators() {
    const totalRegistros = sampleData.reduce((sum, item) => sum + item.TotReg, 0);
    const totalOutliers = sampleData.reduce((sum, item) => sum + item.TotOutlier, 0);
    const totalPuestos = sampleData.length;
    const totalPaises = new Set(sampleData.map(item => item.sIdPaisNacionalidad)).size;
    
    document.getElementById('totalRegistros').textContent = totalRegistros;
    document.getElementById('totalOutliers').textContent = totalOutliers;
    document.getElementById('totalPuestos').textContent = totalPuestos;
    document.getElementById('totalPaises').textContent = totalPaises;
}

// Inicializar gráficos del panel inferior
function initBottomPanelCharts() {
    // Datos de ejemplo más realistas
    const chartData = {
        alertas: {
            alto: 15,
            medio: 28,
            bajo: 42
        },
        nacionalidades: {
            'Venezuela': 35,
            'Colombia': 22,
            'Ecuador': 18,
            'Chile': 12,
            'Brasil': 8
        }
    };

    // Gráfico de alertas por tipo - Doughnut mejorado
    const alertasCtx = document.getElementById('alertasChart');
    if (alertasCtx) {
        new Chart(alertasCtx, {
            type: 'doughnut',
            data: {
                labels: ['Alto Riesgo', 'Medio Riesgo', 'Bajo Riesgo'],
                datasets: [{
                    data: [chartData.alertas.alto, chartData.alertas.medio, chartData.alertas.bajo],
                    backgroundColor: [
                        'rgba(244, 67, 54, 0.8)',
                        'rgba(255, 152, 0, 0.8)',
                        'rgba(255, 235, 59, 0.8)'
                    ],
                    borderColor: [
                        'rgba(244, 67, 54, 1)',
                        'rgba(255, 152, 0, 1)',
                        'rgba(255, 235, 59, 1)'
                    ],
                    borderWidth: 3,
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '60%',
                backgroundColor: '#ffffff',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#333',
                            font: { 
                                size: 13,
                                weight: '500'
                            },
                            padding: 15,
                            usePointStyle: true
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        borderColor: '#0079c1',
                        borderWidth: 1,
                        cornerRadius: 8
                    }
                },
                animation: {
                    animateRotate: true,
                    duration: 2000
                }
            }
        });
    }
    
    // Gráfico de distribución por nacionalidad - Bar mejorado
    const nacionalidadCtx = document.getElementById('nacionalidadChart');
    if (nacionalidadCtx) {
        new Chart(nacionalidadCtx, {
            type: 'bar',
            data: {
                labels: Object.keys(chartData.nacionalidades),
                datasets: [{
                    label: 'Registros',
                    data: Object.values(chartData.nacionalidades),
                    backgroundColor: [
                        'rgba(0, 121, 193, 0.8)',
                        'rgba(0, 121, 193, 0.7)',
                        'rgba(0, 121, 193, 0.6)',
                        'rgba(0, 121, 193, 0.5)',
                        'rgba(0, 121, 193, 0.4)'
                    ],
                    borderColor: [
                        'rgba(0, 121, 193, 1)',
                        'rgba(0, 121, 193, 1)',
                        'rgba(0, 121, 193, 1)',
                        'rgba(0, 121, 193, 1)',
                        'rgba(0, 121, 193, 1)'
                    ],
                    borderWidth: 2,
                    borderRadius: 8,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                backgroundColor: '#ffffff',
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        borderColor: '#0079c1',
                        borderWidth: 1,
                        cornerRadius: 8
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)',
                            drawBorder: false
                        },
                        ticks: {
                            color: '#666',
                            font: { 
                                size: 12,
                                weight: '500'
                            },
                            padding: 10
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: '#666',
                            font: { 
                                size: 12,
                                weight: '500'
                            },
                            padding: 10
                        }
                    }
                },
                animation: {
                    duration: 2000,
                    easing: 'easeInOutQuart'
                }
            }
        });
    }
}

// Inicializar controles de puntos de monitoreo
function initMonitoringPoints() {
    const dropdownToggle = document.getElementById('monitoringDropdownToggle');
    const dropdownContent = document.getElementById('monitoringDropdownContent');
    const toggleAllPoints = document.getElementById('toggleAllPoints');
    
    // Control del dropdown
    if (dropdownToggle && dropdownContent) {
        dropdownToggle.addEventListener('click', function() {
            dropdownContent.classList.toggle('active');
            dropdownToggle.classList.toggle('active');
        });
        
        // Cerrar dropdown al hacer clic fuera
        document.addEventListener('click', function(event) {
            if (!dropdownToggle.contains(event.target) && !dropdownContent.contains(event.target)) {
                dropdownContent.classList.remove('active');
                dropdownToggle.classList.remove('active');
            }
        });
    }
    
    // Control del toggle principal
    if (toggleAllPoints) {
        toggleAllPoints.addEventListener('change', function() {
            const isChecked = this.checked;
            const checkboxes = document.querySelectorAll('#monitoringDropdownContent input[type="checkbox"]');
            
            checkboxes.forEach(checkbox => {
                checkbox.checked = isChecked;
            });
            
            // Actualizar visibilidad de capas
            updateMonitoringLayersVisibility();
        });
    }
    
    // Controles individuales de tipos de puestos
    const typeCheckboxes = document.querySelectorAll('#monitoringDropdownContent input[type="checkbox"]');
    typeCheckboxes.forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            // Verificar si todos están marcados para actualizar el toggle principal
            const allChecked = Array.from(typeCheckboxes).every(cb => cb.checked);
            if (toggleAllPoints) {
                toggleAllPoints.checked = allChecked;
            }
            
            // Actualizar visibilidad de capas
            updateMonitoringLayersVisibility();
        });
    });
}

// Función para actualizar la visibilidad de las capas de monitoreo
function updateMonitoringLayersVisibility() {
    if (!map || !puntosGroup) return;
    
    const layerTypes = {
        'toggleJZ': 'JZ',
        'togglePCM': 'PCM', 
        'togglePCF': 'PCF',
        'toggleAAC': 'AAC',
        'togglePVM': 'PVM',
        'toggleIrregular': 'IRR'
    };
    
    // Actualizar visibilidad de cada tipo de capa
    Object.entries(layerTypes).forEach(([checkboxId, layerType]) => {
        const checkbox = document.getElementById(checkboxId);
        if (checkbox && puntosGroup.layers) {
            const layer = puntosGroup.layers.find(l => l.title === layerType);
            if (layer) {
                layer.visible = checkbox.checked;
            }
        }
    });
    
    // Actualizar la capa principal de puntos
    if (geojsonLayer) {
        const anyVisible = Object.values(layerTypes).some(layerType => {
            const checkboxId = Object.keys(layerTypes).find(key => layerTypes[key] === layerType);
            const checkbox = document.getElementById(checkboxId);
            return checkbox ? checkbox.checked : false;
        });
        geojsonLayer.visible = anyVisible;
    }
}

// Actualizar inicialización
document.addEventListener('DOMContentLoaded', function() {
    initMap();
    initHeader();
    initSidebar();
    initBottomPanel();
    initWidgets();
    initMonitoringPoints();
    loadData();
    startScrollAnimation();
    updateSidebarStats();
    updateBottomPanelIndicators();
    initBottomPanelCharts();
});

// Funciones globales
window.showDetail = showDetail;
window.closeDetail = closeDetail;
window.toggleSearchForm = toggleSearchForm;
window.toggleLayers = toggleLayers;
window.toggleQuery = toggleQuery;
window.searchLocation = searchLocation;
window.executeQuery = executeQuery;
window.buscarCiudad = buscarCiudad;
