// Dashboard WebAlertas - JavaScript Avanzado
// Variables globales
let map, mapView;
let alertLayer; // Solo capa de alertas de la nueva tabla
let selectedAlertLevel = null;
let bottomPanelCollapsed = true;
let rightPanelOpen = true;
let dependenciasData = []; // Almacenar datos de dependencias con alertas de la nueva tabla

// Mapeo de códigos de país a nombres completos
const TABLA_PAISES = {
    "AFG": "Afghanistan", "AGI": "Aguas Internacionales", "AHO": "Antillas Holandesas",
    "ALB": "Albania", "ALG": "Algeria", "AND": "Andorra", "ANG": "Angola",
    "ANT": "Antigua Y Barbuda", "APA": "Apatrida", "ARL": "Argelia", "ARM": "Armenia",
    "ARN": "Argentina", "ARU": "Aruba", "ASA": "Arabia Saudita", "AUL": "Australia",
    "AUR": "Austria", "AVO": "Alto Volta", "AZR": "Azerbaiyan", "BAH": "Bahrein",
    "BAN": "Bangladesh", "BAR": "Barbados", "BEL": "Belgica", "BEN": "Benin",
    "BER": "Bermudas", "BHM": "Bahamas", "BIR": "Birmania", "BLC": "Belice",
    "BLG": "Belarus", "BLR": "Bielorrusia", "BOL": "Bolivia", "BOS": "Bosnia Y Herzegovina",
    "BOT": "Botswana", "BRA": "Brasil", "BRK": "Burkina Faso", "BRU": "Brunei",
    "BUL": "Bulgaria", "BUR": "Burundi", "BUT": "Bhutan", "CAN": "Canada",
    "CEY": "Ceylan", "CHA": "Chad", "CHE": "Rep. Checa", "CHL": "Chile",
    "CHN": "China (rep.popular)", "CHP": "Chipre", "CMA": "Costa Marfil", "CMB": "Camboya",
    "CMR": "Camerun", "CNO": "Corea Del Norte", "COL": "Colombia", "COM": "Comoras (isl)",
    "CON": "Congo", "COT": "Costa De Marfil", "CRI": "Costa Rica", "CRO": "Croacia",
    "CSU": "Corea Del Sur", "CUB": "Cuba", "CUR": "Curazao", "CVE": "Cabo Verde",
    "DIN": "Dinamarca", "DJI": "Djibouti", "DOM": "Dominica", "EAU": "Emiratos Arabes Unidos",
    "ECU": "Ecuador", "EGI": "Egipto", "ERI": "Eritrea", "ESC": "Escocia",
    "ESH": "Saharaui", "ESL": "Eslovenia", "ESP": "España", "EST": "Estonia",
    "ESV": "Eslovaquia", "ETI": "Etiopia", "FIJ": "Fiyi", "FIL": "Filipinas",
    "FIN": "Finlandia", "FRA": "Francia", "GAB": "Gabón", "GAM": "Gambia",
    "GBI": "Guinea Bissau", "GEC": "Guinea Ecuatorial", "GEO": "Georgia", "GHA": "Ghana",
    "GRA": "Granada", "GRB": "Gran Bretaña", "GRE": "Grecia", "GRO": "Groenlandia",
    "GUA": "Guatemala", "GUF": "Guyana Francesa", "GUN": "Guinea", "GUY": "Guyana",
    "HAI": "Haiti", "HNK": "Hong Kong", "HOL": "Holanda", "HON": "Honduras",
    "HUN": "Hungria", "IDI": "India", "IDO": "Indonesia", "ING": "Inglaterra",
    "IRK": "Iraq", "IRL": "Irlanda", "IRN": "Iran", "ISA": "Salomon Isla",
    "ISL": "Islandia", "ISM": "Islas Marshall", "ISR": "Israel", "ITA": "Italia",
    "JAM": "Jamaica", "JAP": "Japón", "JOR": "Jordania", "KAZ": "Kazajstan",
    "KEN": "Kenia", "KIR": "Kiribati", "KOS": "Kosovo", "KRG": "Kirguistan",
    "KUW": "Kuwait", "LAO": "Laos", "LBA": "Libano", "LBE": "Liberia",
    "LBI": "Libia", "LES": "Lesotho", "LET": "Letonia", "LIE": "Liechtenstein",
    "LIT": "Lituania", "LTV": "Letonia (latvia)", "LUX": "Luxemburgo", "MAC": "Macedonia (ex Rep. Yug.)",
    "MAD": "Madagascar", "MAL": "Maldivas", "MAR": "Marruecos", "MAT": "Mauritania",
    "MAU": "Mauricio", "MCU": "Macao", "MEX": "Mexico", "MIC": "Micronesia",
    "MLB": "Malasia", "MLD": "Moldavia", "MLI": "Mali", "MLT": "Malta",
    "MLW": "Malawi", "MNC": "Monaco", "MNE": "Montenegro", "MNG": "Mongolia",
    "MOL": "Moldavia", "MOZ": "Mozambique", "MYA": "Myanmar (birmania)", "NAM": "Namibia",
    "NAU": "Nauru", "NEP": "Nepal", "NGR": "Niger", "NIA": "Nigeria",
    "NIC": "Nicaragua", "NNN": "NNN", "NOR": "Noruega", "NZE": "Nueva Zelanda",
    "OMA": "Oman", "PAK": "Pakistan", "PAL": "Palestina", "PAN": "Panama",
    "PAP": "Papua (ng)", "PAR": "Paraguay", "PBA": "Paises Bajos", "PER": "Peru",
    "PLW": "Palaos", "POL": "Polonia", "POR": "Portugal", "PRI": "Pto.rico",
    "PYF": "Polinesia Francesa", "QAT": "Qatar", "RCE": "Rep. Centroafricana",
    "RDC": "Rep. Democratica Del Congo", "RDO": "Rep. Dominicana", "RFA": "Alemania",
    "ROD": "Rodhesia", "RUM": "Rumania", "RUS": "Rusia", "RWA": "Rwanda",
    "SAF": "Sudafrica", "SAL": "El Salvador", "SAM": "Samoa Occidental",
    "SCN": "San Cristobal Y Nieves", "SEN": "Senegal", "SEY": "Seychelles",
    "SIK": "Sikkim", "SIN": "Singapur", "SIR": "Siria", "SKN": "Saint Kitis Y Nevis",
    "SLE": "Sierra Leona", "SLU": "Santa Lucia", "SMR": "San Marino", "SOM": "Somalia",
    "SRB": "Serbia", "SRI": "Sri Lanka", "STP": "Santo Tome Y Principe", "SUD": "Sudan",
    "SUE": "Suecia", "SUI": "Suiza", "SUR": "Surinam", "SVG": "San Vicente Y Las Granadinas",
    "SWA": "Swazilandia", "SYM": "Serbia Y Montenegro", "TAY": "Tayikistan", "TAZ": "Tanzania",
    "TLD": "Tailandia", "TLS": "Timor Oriental", "TOG": "Togo", "TON": "Tonga",
    "TRI": "Trini.tobag", "TRK": "Turkmenistan", "TUN": "Tunez", "TUR": "Turquia",
    "TUV": "Tuvalu", "TWN": "Taiwan (chn)", "UCR": "Ucrania", "UGA": "Uganda",
    "URU": "Uruguay", "USA": "Ee.uu", "UZB": "Uzbekistan", "VAN": "Vanuatu",
    "VAT": "Vaticano", "VEN": "Venezuela", "VIE": "Vietnam", "YRA": "Yemen",
    "YUG": "R.f.yugoslavia", "ZAI": "Zaire", "ZAM": "Zambia", "ZIM": "Zimbabwe"
};

// Función para obtener el nombre completo del país desde el código
function getNombrePaisCompleto(codigo) {
    if (!codigo || codigo === 'N/A' || codigo === '') return 'N/A';
    return TABLA_PAISES[codigo.toUpperCase()] || codigo;
}

// Función para obtener el nombre completo del grupo etareo desde el código
function getNombreEtareoCompleto(codigo) {
    if (!codigo || codigo === 'N/A' || codigo === '') return 'N/A';
    const mapeoEtareo = {
        'AD': 'Adulto',
        'ME': 'Menor Edad',
        'AM': 'Adulto Mayor'
    };
    return mapeoEtareo[codigo.toUpperCase()] || codigo;
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    createUpdateIndicator();
    initMap();
    // initSidebar(); // Comentado - sidebar oculto
    // initRightPanel(); // Comentado - panel derecho oculto
    // initBottomPanel(); // Comentado - panel inferior oculto
    // No inicializar gráficos aquí, se hará después de cargar datos
    // initCharts(); // Comentado - se inicializará después de cargar datos
    // initControlButtons(); // Comentado - controles del sidebar
    initUserDropdown();
    // initFilters();
    // initTableToggles();
    // initLevelToggles();
    // loadAlertData();
});

// Inicializar toggles de tablas
function initTableToggles() {
    const toggleN3 = document.getElementById('toggleN3');
    const toggleN4 = document.getElementById('toggleN4');
    
    if (toggleN3) {
        toggleN3.addEventListener('change', function() {
            loadDependenciasConAlertas(true);
        });
    }
    
    if (toggleN4) {
        toggleN4.addEventListener('change', function() {
            loadDependenciasConAlertas(true);
        });
    }
}

// Inicializar toggles de niveles
function initLevelToggles() {
    const toggles = ['toggleYellowAlert', 'toggleOrangeAlert', 'toggleRedAlert', 'togglePurpleAlert'];
    
    toggles.forEach(toggleId => {
        const toggle = document.getElementById(toggleId);
        if (toggle) {
            toggle.addEventListener('change', function() {
                loadDependenciasConAlertas(true);
            });
        }
    });
}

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
        "esri/widgets/Legend",
        "esri/widgets/ScaleBar",
        "esri/widgets/Fullscreen"
    ], function(Map, MapView, GeoJSONLayer, FeatureLayer, Graphic, GraphicsLayer, geometryEngine, SimpleFillSymbol, SimpleMarkerSymbol, SimpleLineSymbol, Color, PopupTemplate, Legend, ScaleBar, Fullscreen) {
        
        // Crear mapa
        map = new Map({
            basemap: "dark-gray-vector"
        });

        // Crear vista del mapa
        mapView = new MapView({
            container: "viewDiv",
            map: map,
            center: [-75.0, -9.5], // Centro geográfico de Perú
            zoom: 5, // Zoom más bajo para mostrar todo Perú
            constraints: {
                rotationEnabled: false
            },
            popup: {
                autoOpenEnabled: true,
                autoCloseEnabled: true,
                dockEnabled: false
            }
        });

        // No crear capa de alertas aquí - se creará cuando se carguen los datos reales
        // createAlertLayer(); // Eliminado - solo se usan datos de la nueva tabla

        // Eventos del mapa - esperar a que esté listo antes de agregar widgets
        mapView.when(function() {
            console.log("Mapa cargado correctamente");
            
            // Agregar widgets después de que el mapa esté listo
            const legend = new Legend({
                view: mapView,
                container: document.createElement("div")
            });
            
            // Configurar z-index de la leyenda solo si el container existe
            if (legend.container) {
                legend.container.style.zIndex = "2";
            }
            
            const scaleBar = new ScaleBar({
                view: mapView,
                unit: "metric"
            });
            
            // Configurar z-index del scaleBar solo si el container existe
            if (scaleBar.container) {
                scaleBar.container.style.zIndex = "2";
            }
            
            const fullscreen = new Fullscreen({
                view: mapView
            });
            
            // Configurar z-index del fullscreen solo si el container existe
            if (fullscreen.container) {
                fullscreen.container.style.zIndex = "2";
            }

            // Agregar widgets al mapa - todos en esquina inferior derecha
            mapView.ui.add(scaleBar, "bottom-right");
            mapView.ui.add(fullscreen, "bottom-right");
            
            // Cargar silueta verde de Perú
            loadSiluetaPeru();
            
            // Cargar datos automáticamente cuando el mapa esté listo
            // Esperar un poco más para asegurar que el mapa esté completamente inicializado
            setTimeout(() => {
                console.log('🔄 Iniciando carga de datos después de que el mapa esté listo...');
                console.log('   - map disponible:', !!map);
                console.log('   - mapView disponible:', !!mapView);
                if (map && mapView) {
                    loadDependenciasConAlertas(true);
                } else {
                    console.error('❌ ERROR: El mapa o mapView no están disponibles');
                }
            }, 1500); // Esperar 1.5 segundos para asegurar que todo esté listo
            
            // Cargar alertas naranjas en puestos de control fronterizo
            // COMENTADO: loadAlertasFronterizas() usa datos hardcodeados
            // Ahora todos los puntos vienen de la API /api/datos-mapa/ que usa dependencias.csv
            // loadAlertasFronterizas();
        });
    });
}

// Variable para intervalo de actualización
let updateInterval = null;
let updateIndicator = null;

// Estado de los filtros de niveles de alerta
let alertFiltersState = {
    verde: true,
    ambar: true,
    rojo: true
};

// Crear indicador de actualización
function createUpdateIndicator() {
    if (updateIndicator) return;
    
    updateIndicator = document.createElement('div');
    updateIndicator.className = 'update-indicator';
    updateIndicator.id = 'updateIndicator';
    updateIndicator.innerHTML = `
        <div class="spinner"></div>
        <span>Actualizando alertas...</span>
    `;
    updateIndicator.style.display = 'none';
    document.body.appendChild(updateIndicator);
}

// Mostrar/ocultar indicador de actualización
function showUpdateIndicator() {
    if (updateIndicator) {
        updateIndicator.style.display = 'flex';
    }
}

function hideUpdateIndicator() {
    if (updateIndicator) {
        updateIndicator.style.display = 'none';
    }
}

// Cargar dependencias con alertas desde la API
function loadDependenciasConAlertas(showLoading = false) {
    if (showLoading) {
        showUpdateIndicator();
    }
    
    // Obtener estado de los toggles de tablas
    const incluirN3 = document.getElementById('toggleN3')?.checked !== false;
    const incluirN4 = document.getElementById('toggleN4')?.checked !== false;
    
    // Obtener niveles activos
    const nivel1 = document.getElementById('toggleYellowAlert')?.checked !== false;
    const nivel2 = document.getElementById('toggleOrangeAlert')?.checked !== false;
    const nivel3 = document.getElementById('toggleRedAlert')?.checked !== false;
    const nivel4 = document.getElementById('togglePurpleAlert')?.checked !== false;
    
    // Determinar nivel mínimo y máximo según los toggles activos
    let nivelMin = null;
    let nivelMax = null;
    
    if (nivel1) nivelMin = 1;
    if (nivel2 && nivelMin === null) nivelMin = 2;
    if (nivel3 && nivelMin === null) nivelMin = 3;
    if (nivel4 && nivelMin === null) nivelMin = 4;
    
    if (nivel4) nivelMax = 4;
    else if (nivel3) nivelMax = 3;
    else if (nivel2) nivelMax = 2;
    else if (nivel1) nivelMax = 1;
    
    // Si no hay ningún nivel activo, mostrar todos
    if (nivelMin === null) {
        nivelMin = 1;
        nivelMax = 4;
    }
    
    // Construir URL con parámetros
    let url = `/api/datos-mapa/?nivel_min=${nivelMin}`;
    if (nivelMax) url += `&nivel_max=${nivelMax}`;
    if (!incluirN3) url += `&incluir_n3=false`;
    if (!incluirN4) url += `&incluir_n4=false`;
    
    fetch(url)
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            console.log('✅ Datos recibidos de la API:', data);
            console.log('📊 Total de dependencias:', data.total);
            
            if (data.debug) {
                console.log('🔍 Debug info:', data.debug);
                console.log(`   - Tabla usada: ${data.debug.tabla_usada || 'N/A'}`);
                console.log(`   - Fecha desde: ${data.debug.fecha_desde || 'N/A'}`);
                console.log(`   - Fecha hasta: ${data.debug.fecha_hasta || 'N/A'}`);
                console.log(`   - Alertas encontradas: ${data.debug.alertas_encontradas || 0}`);
            }
            
            dependenciasData = data.dependencias || [];
            
            if (dependenciasData.length === 0) {
                console.warn('⚠️ No se encontraron dependencias con alertas');
                if (data.debug) {
                    console.warn('   Debug:', data.debug);
                    if (data.debug.mensaje) {
                        console.warn(`   Mensaje: ${data.debug.mensaje}`);
                    }
                }
                // Mostrar mensaje al usuario si no hay datos
                showUpdateIndicator();
                setTimeout(() => {
                    hideUpdateIndicator();
                    console.info('💡 Sugerencia: Verificar que haya alertas en el rango de fechas especificado');
                }, 2000);
            } else {
                console.log(`✅ Se encontraron ${dependenciasData.length} dependencias con alertas`);
                // Validar estructura de datos antes de procesar
                dependenciasData.forEach((dep, index) => {
                    console.log(`📋 Dependencia ${index + 1}:`, {
                        nombre: dep.nombre,
                        codigo: dep.codigo,
                        sIdDependencia: dep.sIdDependencia,
                        coordenadas: dep.coordenadas,
                        lng: dep.lng,
                        lat: dep.lat,
                        alertas_total: dep.alertas?.total || 0
                    });
                    
                    if (!dep.coordenadas || !Array.isArray(dep.coordenadas) || dep.coordenadas.length < 2) {
                        console.warn(`⚠️ Dependencia ${index + 1} (${dep.nombre || dep.codigo}) sin coordenadas válidas:`, dep.coordenadas);
                        if (dep.lng && dep.lat) {
                            console.log(`   ℹ️ Usando lng/lat directos: lng=${dep.lng}, lat=${dep.lat}`);
                        }
                    }
                    if (!dep.sIdDependencia) {
                        console.warn(`⚠️ Dependencia ${index + 1} (${dep.nombre || dep.codigo}) sin sIdDependencia`);
                    }
                });
            }
            
            // Crear capa de alertas con los datos recibidos
            console.log('🔄 Llamando a createAlertLayer()...');
            createAlertLayer();
            updateAlertsList();
            updateStatistics();
            
            // Aplicar filtros guardados inmediatamente después de crear la capa
            // (sin delay para evitar que se muestren todos los puntos antes del filtrado)
            // Usar requestAnimationFrame para asegurar que la capa esté completamente creada
            requestAnimationFrame(() => {
                // Restaurar estado de los controles
                const toggleVerde = document.getElementById('toggleVerdeAlert');
                const toggleAmbar = document.getElementById('toggleAmbarAlert');
                const toggleRojo = document.getElementById('toggleRojoAlert');
                
                if (toggleVerde) toggleVerde.checked = alertFiltersState.verde;
                if (toggleAmbar) toggleAmbar.checked = alertFiltersState.ambar;
                if (toggleRojo) toggleRojo.checked = alertFiltersState.rojo;
                
                // Aplicar filtros inmediatamente
                if (typeof filterMarkersByRiskLevel === 'function') {
                    filterMarkersByRiskLevel();
                }
                
                // Inicializar controles flotantes después de cargar datos
                if (typeof initFloatingAlertControls === 'function') {
                    initFloatingAlertControls();
                }
            });
            
            // Inicializar gráficos después de cargar datos
            // Esperar un poco para asegurar que el DOM esté listo
            setTimeout(() => {
                if (!window.chartsInitialized) {
                    window.chartsInitialized = true;
                }
                initCharts();
            }, 500);
            
            hideUpdateIndicator();
            
            // Iniciar actualización automática cada 30 segundos
            if (updateInterval) {
                clearInterval(updateInterval);
            }
            updateInterval = setInterval(() => {
                loadDependenciasConAlertas(true);
            }, 30000); // Actualizar cada 30 segundos
        })
        .catch(error => {
            console.error('❌ Error al cargar dependencias:', error);
            console.error('   Detalles:', error.message);
            console.error('   Stack:', error.stack);
            hideUpdateIndicator();
            
            // Mostrar mensaje de error más descriptivo
            const errorMsg = error.message || 'Error desconocido al cargar datos';
            console.error(`   Error completo: ${errorMsg}`);
            
            // No crear capa vacía en caso de error - solo limpiar
            if (alertLayer) {
                map.layers.remove(alertLayer);
                alertLayer = null;
            }
            
            // Limpiar datos
            dependenciasData = [];
            updateAlertsList();
            updateStatistics();
            if (window.animatedPointsLayer) {
                map.layers.remove(window.animatedPointsLayer);
            }
        });
}

// Crear capa de alertas basada en datos reales con puntos animados
function createAlertLayer() {
    // Validar que el mapa esté disponible
    if (!map) {
        console.error('❌ ERROR: El mapa no está disponible. Esperando a que se inicialice...');
        // Reintentar después de un breve delay
        setTimeout(() => {
            if (map) {
                console.log('✅ Mapa disponible, reintentando crear capa...');
                createAlertLayer();
            } else {
                console.error('❌ ERROR: El mapa aún no está disponible después del reintento');
            }
        }, 500);
        return;
    }
    
    console.log('✅ Mapa disponible, creando capa de alertas...');
    console.log(`📊 Dependencias a procesar: ${dependenciasData.length}`);
    
    require([
        "esri/Graphic",
        "esri/layers/GraphicsLayer",
        "esri/symbols/SimpleMarkerSymbol",
        "esri/symbols/PictureMarkerSymbol",
        "esri/PopupTemplate",
        "esri/geometry/Point",
        "esri/geometry/SpatialReference",
        "esri/core/reactiveUtils"
    ], function(Graphic, GraphicsLayer, SimpleMarkerSymbol, PictureMarkerSymbol, PopupTemplate, Point, SpatialReference, reactiveUtils) {
        
        // Validar nuevamente que el mapa esté disponible dentro del require
        if (!map) {
            console.error('❌ ERROR: El mapa no está disponible dentro del require');
            return;
        }
        
        console.log('✅ Módulos de ArcGIS cargados correctamente');
        
        // Remover TODAS las capas de gráficos anteriores para limpiar puntos antiguos
        if (alertLayer) {
            try {
                map.layers.remove(alertLayer);
                console.log('🗑️ Capa anterior removida');
            } catch (e) {
                console.warn('⚠️ Error al remover capa anterior:', e);
            }
            alertLayer = null;
        }
        if (window.animatedPointsLayer) {
            map.layers.remove(window.animatedPointsLayer);
            window.animatedPointsLayer = null;
        }
        
        // Detener animación anterior si existe
        if (window.animationFrameId) {
            cancelAnimationFrame(window.animationFrameId);
            window.animationFrameId = null;
        }
        
        // Limpiar todas las capas de gráficos del mapa (por si hay otras)
        const graphicsLayers = map.layers.filter(layer => layer.type === "graphics");
        graphicsLayers.forEach(layer => {
            map.layers.remove(layer);
        });
        
        const graphics = [];
        const animatedGraphics = [];
        
        console.log(`Creando capa de alertas con ${dependenciasData.length} dependencias`);
        
        // Crear gráficos solo para dependencias con alertas de riesgo Alto
        dependenciasData.forEach((dep, index) => {
            const alertas = dep.alertas || {};
            
            // Obtener coordenadas - pueden venir como array o como propiedades
            let lng, lat;
            if (dep.coordenadas && Array.isArray(dep.coordenadas) && dep.coordenadas.length >= 2) {
                lng = parseFloat(dep.coordenadas[0]);
                lat = parseFloat(dep.coordenadas[1]);
                console.log(`📍 Coordenadas desde array para ${dep.nombre}: lng=${lng}, lat=${lat}`);
            } else if (dep.lng !== undefined && dep.lat !== undefined) {
                lng = parseFloat(dep.lng);
                lat = parseFloat(dep.lat);
                console.log(`📍 Coordenadas desde lng/lat para ${dep.nombre}: lng=${lng}, lat=${lat}`);
            } else {
                console.error(`❌ Dependencia ${dep.nombre} (${dep.codigo}) no tiene coordenadas válidas:`, {
                    coordenadas: dep.coordenadas,
                    lng: dep.lng,
                    lat: dep.lat,
                    dep_completo: dep
                });
                return; // Saltar esta dependencia si no tiene coordenadas
            }
            
            // Validar que las coordenadas sean números válidos y estén en rangos válidos para Perú
            if (isNaN(lng) || isNaN(lat) || lng === null || lat === null) {
                console.error(`❌ Dependencia ${dep.nombre} (${dep.codigo}) tiene coordenadas inválidas (NaN o null): lng=${lng}, lat=${lat}`);
                return; // Saltar esta dependencia si las coordenadas son inválidas
            }
            
            // Validar rangos para Perú (aproximadamente: lng: -85 a -68, lat: -20 a 0)
            if (lng < -85 || lng > -68 || lat < -20 || lat > 0) {
                console.warn(`⚠️ Dependencia ${dep.nombre} (${dep.codigo}) tiene coordenadas fuera del rango típico de Perú: lng=${lng}, lat=${lat}`);
                // No retornar, solo advertir - puede ser válido
            }
            
            console.log(`✅ Procesando dependencia ${dep.nombre} (${dep.codigo}):`, {
                total: alertas.total,
                alto: alertas.alto,
                coordenadas_finales: [lng, lat],
                coordenadas_originales: dep.coordenadas || [dep.lng, dep.lat],
                lng_validado: lng,
                lat_validado: lat
            });
            
            // Mostrar si tiene alertas de cualquier nivel
            if (alertas.total > 0) {
                // Determinar nivel de riesgo y color según los niveles disponibles
                // Usar semaforización calculada en el backend (Modelo 01 o 02)
                let nivelRiesgo = alertas.nivel_riesgo || 'Bajo';
                let nivelInfo = alertas.nivel_info || {};
                let modeloUsado = alertas.modelo_usado || '01';
                
                // Colores según semaforización
                let color = [255, 152, 0]; // Naranja por defecto (warnings)
                let pulseColor = 'rgba(255, 152, 0, 0.6)';
                let nivelMaximo = 1;
                let tablaOrigen = 'n1';
                
                // Si hay información de semaforización del backend, usarla directamente
                // Los colores ya vienen calculados según la matriz de riesgo:
                // PR = 1,2: Verde (#22C55E) - Bajo
                // PR = 3,4: Amarillo (#EAB308) - Medio
                // PR = 6,9: Rojo (#EF4444) - Alto
                if (nivelInfo && nivelInfo.color) {
                    color = nivelInfo.color;
                    pulseColor = `rgba(${color[0]}, ${color[1]}, ${color[2]}, 0.6)`;
                    nivelMaximo = nivelInfo.nivel || 1;
                    nivelRiesgo = nivelInfo.nivel_riesgo || nivelRiesgo;
                    tablaOrigen = nivelInfo.tabla || 'n1';
                } else {
                    // Fallback: usar lógica basada en niveles con colores de semáforo según matriz de riesgo
                    if (alertas.nivel_3 > 0 || alertas.nivel_4 > 0 || nivelRiesgo === 'Alto') {
                        nivelRiesgo = 'Alto';
                        color = [239, 68, 68]; // Rojo semáforo #EF4444 (PR = 6, 9)
                        pulseColor = 'rgba(239, 68, 68, 0.6)';
                        nivelMaximo = 3;
                        tablaOrigen = 'n3';
                    } else if (alertas.nivel_2 > 0 || nivelRiesgo === 'Medio') {
                        nivelRiesgo = 'Medio';
                        color = [234, 179, 8]; // Amarillo semáforo #EAB308 (PR = 3, 4)
                        pulseColor = 'rgba(234, 179, 8, 0.6)';
                        nivelMaximo = 2;
                        tablaOrigen = 'n2';
                    } else {
                        // Riesgo Bajo - Verde
                        nivelRiesgo = 'Bajo';
                        color = [34, 197, 94]; // Verde semáforo #22C55E (PR = 1, 2)
                        pulseColor = 'rgba(34, 197, 94, 0.6)';
                        nivelMaximo = 1;
                        tablaOrigen = 'n1';
                    }
                }
                
                // Tamaño basado en nivel y cantidad (máximo 30px)
                const baseSize = nivelMaximo === 4 ? 30 : nivelMaximo === 3 ? 26 : nivelMaximo === 2 ? 22 : 18;
                const size = Math.min(baseSize + (alertas.total * 0.5), 30);
                
                // Preparar datos para el botón de correo
                const codigoSeguro = (dep.codigo || dep.sIdDependencia || 'N/A').toString().replace(/[^a-zA-Z0-9_]/g, '_');
                const nombreSeguro = (dep.nombre || 'Sin nombre').replace(/"/g, '&quot;');
                const anomalias = alertas.total || 0;
                
                // Crear contenido del popup simplificado
                let popupContent = `
                    <div class="popup-content" style="min-width: 300px; padding: 16px;">
                        <h4 style="margin-bottom: 16px; color: ${getColorHex(color)}; border-bottom: 2px solid ${getColorHex(color)}; padding-bottom: 8px; font-size: 20px;">${dep.nombre}</h4>
                        <div style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 20px;">
                            <p style="margin: 0; font-size: 14px;"><strong>Código:</strong> ${dep.codigo || dep.sIdDependencia || 'N/A'}</p>
                            <p style="margin: 0; font-size: 14px;"><strong>Ciudad:</strong> ${dep.ciudad || 'N/A'}</p>
                            <p style="margin: 0; font-size: 14px;"><strong>Estado:</strong> ${dep.estado || 'N/A'}</p>
                        </div>
                    </div>
                `;
                
                // Crear geometría de punto usando Point de ArcGIS
                const pointGeometry = new Point({
                    longitude: lng,
                    latitude: lat,
                    spatialReference: { wkid: 4326 } // WGS84
                });
                
                console.log(`🎯 Creando gráfico para ${dep.nombre}:`, {
                    lng: lng,
                    lat: lat,
                    geometry: pointGeometry,
                    geometry_longitude: pointGeometry.longitude,
                    geometry_latitude: pointGeometry.latitude,
                    spatialReference: pointGeometry.spatialReference
                });
                
                // Determinar visibilidad inicial según filtros activos (ANTES de crear el gráfico)
                const toggleVerde = document.getElementById('toggleVerdeAlert');
                const toggleAmbar = document.getElementById('toggleAmbarAlert');
                const toggleRojo = document.getElementById('toggleRojoAlert');
                
                const verdeActivo = toggleVerde?.checked !== false;
                const ambarActivo = toggleAmbar?.checked !== false;
                const rojoActivo = toggleRojo?.checked !== false;
                
                // Determinar si este gráfico debe ser visible según su nivel de riesgo y los filtros
                let esVisible = false;
                if (nivelRiesgo === 'Bajo' && verdeActivo) {
                    esVisible = true;
                } else if (nivelRiesgo === 'Medio' && ambarActivo) {
                    esVisible = true;
                } else if (nivelRiesgo === 'Alto' && rojoActivo) {
                    esVisible = true;
                }
                
                // Ajustar opacidad del color según visibilidad
                const colorConOpacidad = esVisible ? color : [color[0], color[1], color[2], 0];
                
                // Marcador principal con animación de parpadeo
                const mainGraphic = new Graphic({
                    geometry: pointGeometry,
                    symbol: new SimpleMarkerSymbol({
                        color: colorConOpacidad,
                        size: size,
                        outline: {
                            color: [255, 255, 255],
                            width: 4
                        },
                        style: "circle"
                    }),
                    attributes: {
                        id: dep.id,
                        codigo: dep.codigo,
                        sIdDependencia: dep.sIdDependencia || dep.codigo,
                        nombre: dep.nombre,
                        ciudad: dep.ciudad,
                        estado: dep.estado,
                        alertas: alertas,
                        nivel_riesgo: nivelRiesgo,
                        nivel_maximo: nivelMaximo,
                        tabla_origen: tablaOrigen,
                        color: color,
                        pulse_color: pulseColor
                    },
                    popupTemplate: {
                        title: dep.nombre,
                        content: popupContent
                    },
                    visible: esVisible  // Establecer visibilidad desde el inicio
                });
                
                graphics.push(mainGraphic);
                
                // Crear anillos de pulso alrededor del marcador principal
                // Usar el mismo color del nivel de riesgo para los anillos parpadeantes
                const numPulseRings = nivelMaximo; // Más anillos para niveles más altos
                const baseRadius = 0.005; // Radio base en grados
                // Usar el color del nivel de riesgo en lugar de naranja fijo
                const pulseColorArray = color; // Verde, Ámbar o Rojo según el nivel
                
                for (let i = 0; i < numPulseRings; i++) {
                    // Los puntos animados tienen la misma visibilidad que el gráfico principal
                    const pulseOpacity = esVisible ? 0.3 : 0;
                    const pulsePoint = new Graphic({
                        geometry: new Point({
                            longitude: lng,
                            latitude: lat,
                            spatialReference: { wkid: 4326 }
                        }),
                        symbol: new SimpleMarkerSymbol({
                            color: [pulseColorArray[0], pulseColorArray[1], pulseColorArray[2], pulseOpacity], // Opacidad según filtro
                            size: Math.min(size + (i * 6), 30), // Anillos más pequeños, máximo 30px
                            outline: {
                                color: [pulseColorArray[0], pulseColorArray[1], pulseColorArray[2], esVisible ? 0.6 : 0],
                                width: 2
                            },
                            style: "circle"
                        }),
                        attributes: {
                            centerLng: lng,
                            centerLat: lat,
                            radius: baseRadius,
                            pulseIndex: i,
                            depId: dep.id,
                            color: pulseColorArray, // Usar color del nivel de riesgo (verde, ámbar o rojo)
                            pulseColor: pulseColor,
                            animationPhase: i * 0.2, // Fase más cercana para parpadeo más constante
                            baseSize: size
                        },
                        visible: esVisible  // Establecer visibilidad desde el inicio
                    });
                    
                    animatedGraphics.push(pulsePoint);
                }
            }
        });
        
        console.log(`📊 Total gráficos creados: ${graphics.length} principales, ${animatedGraphics.length} animados`);
        
        // Validar que el mapa esté disponible antes de agregar capas
        if (!map) {
            console.error('❌ ERROR CRÍTICO: El mapa no está disponible al intentar agregar gráficos');
            return;
        }
        
        // Solo crear capas si hay gráficos
        if (graphics.length > 0) {
            console.log(`🎨 Creando capa con ${graphics.length} gráficos...`);
            
            // Verificar cada gráfico antes de agregarlo
            graphics.forEach((g, idx) => {
                if (!g.geometry) {
                    console.error(`❌ Gráfico ${idx} no tiene geometría:`, g);
                } else {
                    console.log(`✅ Gráfico ${idx} (${g.attributes?.nombre || 'sin nombre'}):`, {
                        longitude: g.geometry.longitude,
                        latitude: g.geometry.latitude,
                        spatialReference: g.geometry.spatialReference?.wkid
                    });
                }
            });
            
            // Crear capa de gráficos principales
            // Los gráficos ya tienen la visibilidad correcta establecida desde su creación
            alertLayer = new GraphicsLayer({
                title: "Anomalías Migratorias - Todos los Niveles",
                graphics: graphics
            });
            
            try {
                console.log(`🗺️ Agregando capa al mapa (map.layers.length antes: ${map.layers.length})...`);
                map.layers.add(alertLayer);
                console.log(`✅ Capa de alertas agregada al mapa con ${graphics.length} gráficos`);
                console.log(`🗺️ Capas en el mapa ahora: ${map.layers.length}`);
                console.log(`📍 Puntos en el mapa:`, graphics.map((g, idx) => ({
                    indice: idx,
                    nombre: g.attributes?.nombre || 'sin nombre',
                    codigo: g.attributes?.codigo || 'sin código',
                    coordenadas: g.geometry?.longitude && g.geometry?.latitude ? 
                        [g.geometry.longitude, g.geometry.latitude] : 'N/A',
                    tiene_geometria: !!g.geometry,
                    tiene_atributos: !!g.attributes
                })));
                
                // Verificar que la capa se agregó correctamente
                const capaEncontrada = map.layers.find(l => l === alertLayer);
                if (capaEncontrada) {
                    console.log(`✅ Capa encontrada en el mapa. Gráficos en la capa: ${capaEncontrada.graphics?.length || 0}`);
                } else {
                    console.error(`❌ ERROR: La capa no se encontró en el mapa después de agregarla`);
                }
                
                // No centrar automáticamente - mantener vista de todo Perú
                // El mapa ya está configurado para mostrar todo Perú por defecto
                console.log(`✅ ${graphics.length} puntos agregados al mapa. Vista mantiene todo Perú visible.`);
            } catch (e) {
                console.error('❌ ERROR al agregar capa al mapa:', e);
                console.error('   Stack:', e.stack);
            }
            
            // Crear capa de puntos animados
            if (animatedGraphics.length > 0) {
                window.animatedPointsLayer = new GraphicsLayer({
                    title: "Puntos Animados de Anomalías",
                    graphics: animatedGraphics
                });
                
                // Los puntos animados ya tienen la visibilidad correcta establecida desde su creación
                
                map.layers.add(window.animatedPointsLayer);
                console.log(`Capa de puntos animados agregada con ${animatedGraphics.length} gráficos`);
                
                // Iniciar animación de puntos
                startAnimatedPoints();
            }
        } else {
            console.warn('No se crearon gráficos - no hay dependencias con coordenadas válidas');
        }
        
        // Aplicar filtros guardados después de crear la capa (por si cambian los controles)
        // Esto asegura que los filtros se mantengan sincronizados
        if (typeof filterMarkersByRiskLevel === 'function' && alertLayer) {
            requestAnimationFrame(() => {
                filterMarkersByRiskLevel();
            });
        }
        
        // Evento click en los gráficos - abrir panel automáticamente
        if (mapView) {
            mapView.on("click", function(event) {
                mapView.hitTest(event).then(function(response) {
                    console.log('🖱️ Click detectado, resultados:', response.results.length);
                    if (response.results.length > 0) {
                        // Buscar el gráfico de la capa de alertas principales
                        let graphic = null;
                        for (let result of response.results) {
                            if (result.graphic && result.graphic.attributes && result.graphic.attributes.nombre) {
                                // Verificar si es de la capa de alertas principales (no de los anillos animados)
                                const layer = result.graphic.layer;
                                if (layer && layer.title === "Alertas Migratorias") {
                                    graphic = result.graphic;
                                    break;
                                } else if (!layer || layer.title !== "Puntos Animados de Anomalías") {
                                    // Si no tiene capa específica o no es la capa de anillos, usar este
                                    graphic = result.graphic;
                                    break;
                                }
                            }
                        }
                        
                        if (graphic && graphic.attributes && graphic.attributes.nombre) {
                            console.log('✅ Gráfico encontrado, abriendo panel:', graphic.attributes);
                            updateInfoPanel(graphic.attributes);
                            
                            // Abrir automáticamente el panel de detalle de alertas
                            const sIdDependencia = graphic.attributes.sIdDependencia || graphic.attributes.codigo;
                            const nombre = graphic.attributes.nombre;
                            if (sIdDependencia) {
                                console.log('📂 Abriendo panel para:', { sIdDependencia, nombre });
                                openAlertDetailPanel(sIdDependencia, nombre);
                            } else {
                                console.warn('⚠️ No se encontró sIdDependencia en:', graphic.attributes);
                            }
                        } else {
                            console.log('⚠️ No se encontró gráfico válido con atributos');
                        }
                    }
                });
            });
            
            // Configurar botones cuando se abre el popup y abrir panel automáticamente
            // Usar reactiveUtils.watch() para compatibilidad con ArcGIS JS API 4.x
            if (mapView && mapView.popup && reactiveUtils) {
                reactiveUtils.watch(
                    () => mapView.popup.visible,
                    (visible) => {
                        if (visible) {
                            console.log('👁️ Popup visible - abriendo panel automáticamente');
                            
                            // Obtener el feature seleccionado del popup
                            const selectedFeature = mapView.popup.selectedFeature;
                            if (selectedFeature && selectedFeature.attributes) {
                                const attrs = selectedFeature.attributes;
                                const sIdDependencia = attrs.sIdDependencia || attrs.codigo;
                                const nombre = attrs.nombre;
                                
                                if (sIdDependencia && nombre) {
                                    console.log('📂 Abriendo panel automáticamente desde popup:', { sIdDependencia, nombre });
                                    // Esperar un poco para que el popup se renderice completamente
                                    setTimeout(() => {
                                        openAlertDetailPanel(sIdDependencia, nombre);
                                    }, 100);
                                }
                            }
                            
                            // Esperar a que el popup se renderice completamente
                            setTimeout(() => {
                                setupPopupButtons();
                                setupDetalleButtons();
                            }, 100);
                            setTimeout(() => {
                                setupPopupButtons();
                                setupDetalleButtons();
                            }, 300);
                            setTimeout(() => {
                                setupPopupButtons();
                                setupDetalleButtons();
                            }, 600);
                        }
                    }
                );
                
                // También observar cambios en selectedFeature
                reactiveUtils.watch(
                    () => mapView.popup.selectedFeature,
                    (feature) => {
                        if (feature && feature.attributes) {
                            const attrs = feature.attributes;
                            const sIdDependencia = attrs.sIdDependencia || attrs.codigo;
                            const nombre = attrs.nombre;
                            
                            if (sIdDependencia && nombre) {
                                console.log('📂 Abriendo panel automáticamente desde selectedFeature:', { sIdDependencia, nombre });
                                setTimeout(() => {
                                    openAlertDetailPanel(sIdDependencia, nombre);
                                }, 100);
                            }
                        }
                    }
                );
            }
        }
    });
}

// Animar anillos de pulso alrededor de las dependencias
function startAnimatedPoints() {
    if (!window.animatedPointsLayer || !mapView) return;
    
    // Detener animación anterior si existe
    if (window.animationFrameId) {
        cancelAnimationFrame(window.animationFrameId);
    }
    
    let startTime = Date.now();
    
    function animate() {
        if (!window.animatedPointsLayer) {
            return;
        }
        
        const currentTime = Date.now();
        const elapsed = (currentTime - startTime) / 1000; // Tiempo en segundos
        
        require(["esri/geometry/Point", "esri/symbols/SimpleMarkerSymbol"], function(Point, SimpleMarkerSymbol) {
            if (!window.animatedPointsLayer) return;
            
            const graphics = window.animatedPointsLayer.graphics;
            
            graphics.forEach(graphic => {
                const attrs = graphic.attributes;
                if (attrs && attrs.centerLng && attrs.centerLat && attrs.pulseIndex !== undefined) {
                    // Calcular fase de animación (0 a 2π) - más rápido para parpadeo constante
                    const phase = (elapsed * 2.5 + (attrs.animationPhase || 0)) % (Math.PI * 2); // Aumentado de 0.8 a 2.5 para parpadeo más rápido
                    
                    // Calcular opacidad usando función seno para efecto de pulso constante
                    const opacity = 0.1 + (Math.sin(phase) * 0.6); // Oscila entre 0.1 y 0.7 para parpadeo más visible
                    
                    // Calcular tamaño del anillo (pulsa entre 1x y 1.4x - más pequeño)
                    const sizeMultiplier = 1 + (Math.sin(phase) * 0.4); // Reducido de 0.8 a 0.4 para anillos más pequeños
                    const baseSize = Math.min(attrs.baseSize || 30, 30); // Asegurar máximo 30px
                    const currentSize = Math.min(baseSize * sizeMultiplier, 30); // Limitar a 30px máximo
                    
                    // Obtener color del atributo
                    const color = attrs.color || [76, 175, 80];
                    
                    // Actualizar símbolo con nueva opacidad y tamaño
                    graphic.symbol = new SimpleMarkerSymbol({
                        color: [color[0], color[1], color[2], opacity],
                        size: currentSize,
                        outline: {
                            color: [color[0], color[1], color[2], Math.min(opacity * 1.5, 1)],
                            width: 3
                        },
                        style: "circle"
                    });
                    
                    // Mantener geometría en el centro
                    graphic.geometry = new Point({
                        longitude: attrs.centerLng,
                        latitude: attrs.centerLat,
                        spatialReference: { wkid: 4326 }
                    });
                }
            });
        });
        
        window.animationFrameId = requestAnimationFrame(animate);
    }
    
    animate();
}

// Obtener color según el nivel de riesgo
function getRiesgoColor(riesgo) {
    switch(riesgo) {
        case 'Crítico':
            return [156, 39, 176]; // Morado
        case 'Alto':
            return [244, 67, 54]; // Rojo
        case 'Medio':
            return [255, 152, 0]; // Naranja
        case 'Bajo':
            return [255, 235, 59]; // Amarillo
        default:
            return [255, 235, 59]; // Amarillo por defecto
    }
}

// Convertir color RGB a hex
function getColorHex(rgb) {
    return '#' + rgb.map(c => {
        const hex = c.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
    }).join('');
}

// Obtener tamaño del marcador según cantidad de alertas
function getMarkerSize(totalAlertas) {
    if (totalAlertas >= 10) return 30;
    if (totalAlertas >= 5) return 25;
    return 20;
}

// Actualizar panel de información
function updateInfoPanel(feature) {
    const detailsTab = document.getElementById('details-tab');
    if (!detailsTab) {
        // El elemento details-tab ya no existe, esta función es legacy
        console.log('⚠️ updateInfoPanel: details-tab no encontrado, omitiendo actualización');
        return;
    }
    const alertas = feature.alertas || {};
    const nivelRiesgo = feature.nivel_riesgo || 'Bajo';
    
    // Determinar color según nivel (nuevos colores)
    let riesgoColor = '#4caf50'; // Verde por defecto (Nivel 1)
    let tablaOrigen = 'N1';
    if (nivelRiesgo === 'Crítico') {
        riesgoColor = '#f44336'; // Rojo - Nivel 4 (Tabla N4)
        tablaOrigen = 'N4';
    } else if (nivelRiesgo === 'Alto') {
        riesgoColor = '#ff9800'; // Naranja - Nivel 3 (Tabla N3)
        tablaOrigen = 'N3';
    } else if (nivelRiesgo === 'Medio') {
        riesgoColor = '#2196f3'; // Azul - Nivel 2 (Tabla N2)
        tablaOrigen = 'N2';
    } else if (nivelRiesgo === 'Bajo') {
        riesgoColor = '#4caf50'; // Verde - Nivel 1 (Tabla N1)
        tablaOrigen = 'N1';
    }
    
    let html = `
        <h5>${feature.nombre}</h5>
        <div class="detail-item">
            <strong>Código:</strong> ${feature.codigo || 'N/A'}
        </div>
        <div class="detail-item">
            <strong>Ciudad:</strong> ${feature.ciudad || 'N/A'}
        </div>
        <div class="detail-item">
            <strong>Estado:</strong> ${feature.estado || 'N/A'}
        </div>
        <hr>
        <h6>Resumen de Anomalías</h6>
        <div class="detail-item">
            <strong>Total de Anomalías:</strong> ${alertas.total || 0}
        </div>
        ${alertas.total_n3 > 0 || alertas.total_n4 > 0 ? `
        <div class="detail-item">
            <strong>Fuentes:</strong> 
            ${alertas.total_n3 > 0 ? `<span style="color: #2196f3;">Tabla N3: ${alertas.total_n3}</span>` : ''}
            ${alertas.total_n3 > 0 && alertas.total_n4 > 0 ? ' | ' : ''}
            ${alertas.total_n4 > 0 ? `<span style="color: #4caf50;">Tabla N4: ${alertas.total_n4}</span>` : ''}
        </div>
        ` : ''}
        <div class="detail-item">
            <strong>Nivel de Riesgo:</strong> <span style="color: ${riesgoColor}; font-weight: bold; font-size: 16px;">${nivelRiesgo}</span>
            <span style="background: ${riesgoColor}; color: white; padding: 2px 8px; border-radius: 12px; font-size: 10px; font-weight: 600; margin-left: 8px;">Tabla ${tablaOrigen}</span>
        </div>
        <hr>
        <h6>Desglose por Nivel y Tabla:</h6>
        ${alertas.nivel_1 > 0 ? `<div class="detail-item" style="display: flex; align-items: center; gap: 8px; padding: 6px; background: #f0fdf4; border-radius: 4px; border-left: 3px solid #4caf50; margin-bottom: 4px;">
            <span style="width: 12px; height: 12px; background: #4caf50; border-radius: 50%; display: inline-block; animation: pulse-green 2s infinite;"></span>
            <strong style="color: #4caf50;">Nivel 1 (Bajo) - Tabla N1:</strong> ${alertas.nivel_1}
        </div>` : ''}
        ${alertas.nivel_2 > 0 ? `<div class="detail-item" style="display: flex; align-items: center; gap: 8px; padding: 6px; background: #eff6ff; border-radius: 4px; border-left: 3px solid #2196f3; margin-bottom: 4px;">
            <span style="width: 12px; height: 12px; background: #2196f3; border-radius: 50%; display: inline-block; animation: pulse-blue 2s infinite;"></span>
            <strong style="color: #2196f3;">Nivel 2 (Medio) - Tabla N2:</strong> ${alertas.nivel_2}
        </div>` : ''}
        ${alertas.nivel_3 > 0 ? `<div class="detail-item" style="display: flex; align-items: center; gap: 8px; padding: 6px; background: #fff7ed; border-radius: 4px; border-left: 3px solid #ff9800; margin-bottom: 4px;">
            <span style="width: 12px; height: 12px; background: #ff9800; border-radius: 50%; display: inline-block; animation: pulse-orange 2s infinite;"></span>
            <strong style="color: #ff9800;">Nivel 3 (Alto) - Tabla N3:</strong> ${alertas.nivel_3}
        </div>` : ''}
        ${alertas.nivel_4 > 0 ? `<div class="detail-item" style="display: flex; align-items: center; gap: 8px; padding: 6px; background: #fef2f2; border-radius: 4px; border-left: 3px solid #f44336; margin-bottom: 4px;">
            <span style="width: 12px; height: 12px; background: #f44336; border-radius: 50%; display: inline-block; animation: pulse-red 1.5s infinite;"></span>
            <strong style="color: #f44336;">Nivel 4 (Crítico) - Tabla N4:</strong> ${alertas.nivel_4}
        </div>` : ''}
        ${alertas.max_outlier ? `<div class="detail-item"><strong>Máximo Outlier ARIMA:</strong> ${alertas.max_outlier}</div>` : ''}
    `;
    
    // Agregar detalles de alertas si existen
    if (alertas.detalle && alertas.detalle.length > 0) {
        html += '<hr><h6>Detalles de Anomalías:</h6><ul style="max-height: 200px; overflow-y: auto; font-size: 12px;">';
        alertas.detalle.forEach(alerta => {
            const nivelInfo = alerta.nivel_info || {};
            const color = nivelInfo.color_hex || '#ffeb3b';
            const riesgo = nivelInfo.riesgo || 'Bajo';
            const outliers = alerta.outliers_arima || 0;
            const tabla = alerta.tabla_origen || 'n4';
            const tablaColor = tabla === 'n3' ? '#2196f3' : '#4caf50';
            
            html += `<li style="border-left: 3px solid ${color}; padding-left: 8px; margin-bottom: 8px;">`;
            html += `<strong style="color: ${color};">Nivel ${nivelInfo.nivel || 1} (${riesgo})</strong> `;
            html += `<span style="color: ${tablaColor}; font-size: 10px;">[${tabla.toUpperCase()}]</span><br>`;
            html += `<small>Outliers: ${outliers} | `;
            if (alerta.sIdPaisNacionalidad) {
                html += `País: ${alerta.sIdPaisNacionalidad} | `;
            }
            if (alerta.sTipo) {
                html += `Tipo: ${alerta.sTipo === 'E' ? 'Entrada' : 'Salida'} | `;
            }
            if (alerta.etareo) {
                html += `Edad: ${getNombreEtareoCompleto(alerta.etareo)} | `;
            }
            if (alerta.sSexo) {
                html += `Sexo: ${alerta.sSexo} | `;
            }
            if (alerta.dFechaControl) {
                html += `Fecha: ${alerta.dFechaControl}`;
            }
            html += '</small></li>';
        });
        html += '</ul>';
    }
    
    html += `<div class="detail-item">
        <strong>Última Actualización:</strong> ${new Date().toLocaleString()}
    </div>`;
    
    detailsTab.innerHTML = html;
    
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
    updateAlertsList();
}

// Actualizar lista de alertas con datos reales (solo riesgo Alto)
function updateAlertsList() {
    const alertsList = document.getElementById('alerts-list');
    if (!alertsList) return;
    
    alertsList.innerHTML = '';
    
    // Filtrar dependencias con alertas de cualquier nivel
    const dependenciasConAlertas = dependenciasData.filter(dep => {
        const alertas = dep.alertas || {};
        return alertas.total > 0;
    });
    
    if (dependenciasConAlertas.length === 0) {
        alertsList.innerHTML = '<p style="padding: 20px; text-align: center; color: #666;">No hay anomalías activas</p>';
        return;
    }
    
    dependenciasConAlertas.forEach(dep => {
        const alertas = dep.alertas || {};
        // Determinar nivel de riesgo y color según nuevos colores
        let nivelRiesgo = 'Bajo';
        let colorHex = '#4caf50'; // Verde - Nivel 1
        let tablaOrigen = 'N1';
        
        if (alertas.nivel_4 > 0) {
            nivelRiesgo = 'Crítico';
            colorHex = '#f44336'; // Rojo - Nivel 4 (Tabla N4)
            tablaOrigen = 'N4';
        } else if (alertas.nivel_3 > 0) {
            nivelRiesgo = 'Alto';
            colorHex = '#ff9800'; // Naranja - Nivel 3 (Tabla N3)
            tablaOrigen = 'N3';
        } else if (alertas.nivel_2 > 0) {
            nivelRiesgo = 'Medio';
            colorHex = '#2196f3'; // Azul - Nivel 2 (Tabla N2)
            tablaOrigen = 'N2';
        } else if (alertas.nivel_1 > 0) {
            nivelRiesgo = 'Bajo';
            colorHex = '#4caf50'; // Verde - Nivel 1 (Tabla N1)
            tablaOrigen = 'N1';
        }
        
        const alertItem = document.createElement('div');
        alertItem.className = 'alert-item';
        alertItem.style.cursor = 'pointer';
        alertItem.style.borderLeft = `4px solid ${colorHex}`;
        alertItem.style.animation = 'pulse 2s infinite';
        alertItem.innerHTML = `
            <div class="alert-header">
                <span class="alert-name">${dep.nombre}</span>
                <span class="alert-type" style="background-color: ${colorHex}; color: white; padding: 4px 8px; border-radius: 4px;">${nivelRiesgo}</span>
            </div>
            <div class="alert-details">
                <span style="color: ${colorHex}; font-weight: bold;">Total: ${alertas.total} anomalías</span>
                <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px;">
                    ${alertas.nivel_1 > 0 ? `<span style="color: #ffeb3b; font-size: 11px;">N1: ${alertas.nivel_1}</span>` : ''}
                    ${alertas.nivel_2 > 0 ? `<span style="color: #ff9800; font-size: 11px;">N2: ${alertas.nivel_2}</span>` : ''}
                    ${alertas.nivel_3 > 0 ? `<span style="color: #f44336; font-size: 11px;">N3: ${alertas.nivel_3}</span>` : ''}
                    ${alertas.nivel_4 > 0 ? `<span style="color: #9c27b0; font-size: 11px;">N4: ${alertas.nivel_4}</span>` : ''}
                </div>
                ${(alertas.total_n3 > 0 || alertas.total_n4 > 0) ? `
                <div style="display: flex; gap: 8px; margin-top: 4px; font-size: 10px;">
                    ${alertas.total_n3 > 0 ? `<span style="color: #2196f3;">N3: ${alertas.total_n3}</span>` : ''}
                    ${alertas.total_n4 > 0 ? `<span style="color: #4caf50;">N4: ${alertas.total_n4}</span>` : ''}
                </div>
                ` : ''}
            </div>
        `;
        
        alertItem.addEventListener('click', function() {
            updateInfoPanel({
                nombre: dep.nombre,
                codigo: dep.codigo,
                ciudad: dep.ciudad,
                estado: dep.estado,
                alertas: alertas,
                nivel_riesgo: nivelRiesgo,
                max_outlier: alertas.max_outlier || 0
            });
            
            // Centrar mapa en la dependencia
            if (mapView) {
                require(["esri/geometry/Point"], function(Point) {
                    mapView.goTo({
                        center: [dep.lng, dep.lat],
                        zoom: 10
                    });
                });
            }
        });
        
        alertsList.appendChild(alertItem);
    });
}

// Cargar datos de alertas
function loadAlertData() {
    // Los datos se cargan en loadDependenciasConAlertas()
    // Esta función ya no crea puntos antiguos - solo se usan datos de la nueva tabla
    console.log("Los datos de alertas se cargan desde la API en loadDependenciasConAlertas()");
}

// Actualizar estadísticas
function updateStatistics() {
    const totalDependencias = dependenciasData.length;
    const dependenciasConAlertas = dependenciasData.filter(dep => {
        const alertas = dep.alertas || {};
        return alertas.total > 0;
    }).length;
    
    let totalAlertas = 0;
    let totalNivel1 = 0;
    let totalNivel2 = 0;
    let totalNivel3 = 0;
    let totalNivel4 = 0;
    let totalN3 = 0;
    let totalN4 = 0;
    
    dependenciasData.forEach(dep => {
        const alertas = dep.alertas || {};
        totalAlertas += alertas.total || 0;
        totalNivel1 += alertas.nivel_1 || 0;
        totalNivel2 += alertas.nivel_2 || 0;
        totalNivel3 += alertas.nivel_3 || 0;
        totalNivel4 += alertas.nivel_4 || 0;
        totalN3 += alertas.total_n3 || 0;
        totalN4 += alertas.total_n4 || 0;
    });
    
    // Actualizar contadores en el sidebar
    const totalAlertasEl = document.getElementById('totalAlertas');
    if (totalAlertasEl) {
        totalAlertasEl.textContent = totalAlertas;
    }
    
    const nivel1El = document.getElementById('nivel1Alertas');
    if (nivel1El) {
        nivel1El.textContent = totalNivel1;
        nivel1El.style.color = '#4caf50'; // Verde
    }
    
    const nivel2El = document.getElementById('nivel2Alertas');
    if (nivel2El) {
        nivel2El.textContent = totalNivel2;
        nivel2El.style.color = '#2196f3'; // Azul
    }
    
    const nivel3El = document.getElementById('nivel3Alertas');
    if (nivel3El) {
        nivel3El.textContent = totalNivel3;
        nivel3El.style.color = '#ff9800'; // Naranja
    }
    
    const nivel4El = document.getElementById('nivel4Alertas');
    if (nivel4El) {
        nivel4El.textContent = totalNivel4;
        nivel4El.style.color = '#f44336'; // Rojo
    }
    
    const totalN3El = document.getElementById('totalN3');
    if (totalN3El) {
        totalN3El.textContent = totalN3;
        totalN3El.style.color = '#ff9800'; // Naranja (Tabla N3)
    }
    
    const totalN4El = document.getElementById('totalN4');
    if (totalN4El) {
        totalN4El.textContent = totalN4;
        totalN4El.style.color = '#f44336'; // Rojo (Tabla N4)
    }
    
    // Actualizar gráficos con nuevos datos
    if (window.chartsInitialized) {
        initCharts();
    }
}

// Inicializar gráficos profesionales
function initCharts() {
    console.log('Inicializando gráficos...');
    console.log('Dependencias disponibles:', dependenciasData.length);
    
    // Verificar que Chart.js esté disponible
    if (typeof Chart === 'undefined') {
        console.error('Chart.js no está cargado. Esperando...');
        setTimeout(initCharts, 500);
        return;
    }
    
    // Verificar que haya datos
    if (!dependenciasData || dependenciasData.length === 0) {
        console.warn('No hay datos de dependencias aún. Los gráficos se inicializarán cuando haya datos.');
        return;
    }
    
    // Destruir gráficos anteriores si existen
    destroyAllCharts();
    
    // Crear nuevos gráficos con datos reales
    try {
        initNivelesChart();
        initTablasChart();
        initTopDependenciasChart();
        initComparativaChart();
        initGeograficaChart();
        
        // Actualizar indicadores
        updateIndicators();
        
        console.log('Gráficos inicializados correctamente');
    } catch (error) {
        console.error('Error al inicializar gráficos:', error);
    }
}

// Variables globales para almacenar instancias de gráficos
window.chartInstances = {};

// Destruir todos los gráficos anteriores
function destroyAllCharts() {
    Object.keys(window.chartInstances).forEach(chartId => {
        if (window.chartInstances[chartId]) {
            window.chartInstances[chartId].destroy();
            delete window.chartInstances[chartId];
        }
    });
}

// Gráfico de distribución por niveles (Dona)
function initNivelesChart() {
    const ctx = document.getElementById('nivelesChart');
    if (!ctx) {
        console.warn('Canvas nivelesChart no encontrado');
        return;
    }
    
    // Calcular datos de niveles
    let nivel1 = 0, nivel2 = 0, nivel3 = 0, nivel4 = 0;
    dependenciasData.forEach(dep => {
        const alertas = dep.alertas || {};
        nivel1 += alertas.nivel_1 || 0;
        nivel2 += alertas.nivel_2 || 0;
        nivel3 += alertas.nivel_3 || 0;
        nivel4 += alertas.nivel_4 || 0;
    });
    
    window.chartInstances.nivelesChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Nivel 1 (Bajo)', 'Nivel 2 (Medio)', 'Nivel 3 (Alto)', 'Nivel 4 (Crítico)'],
            datasets: [{
                data: [nivel1, nivel2, nivel3, nivel4],
                backgroundColor: [
                    'rgba(76, 175, 80, 0.8)',
                    'rgba(33, 150, 243, 0.8)',
                    'rgba(255, 152, 0, 0.8)',
                    'rgba(244, 67, 54, 0.8)'
                ],
                borderColor: [
                    '#4caf50',
                    '#2196f3',
                    '#ff9800',
                    '#f44336'
                ],
                borderWidth: 3,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 15,
                        font: {
                            size: 11,
                            weight: '500'
                        },
                        color: '#374151',
                        usePointStyle: true,
                        pointStyle: 'circle'
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    padding: 12,
                    titleFont: { size: 14, weight: 'bold' },
                    bodyFont: { size: 13 },
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                }
            },
            cutout: '60%'
        }
    });
}

// Gráfico de tablas N3 vs N4
function initTablasChart() {
    const ctx = document.getElementById('tablasChart');
    if (!ctx) {
        console.warn('Canvas tablasChart no encontrado');
        return;
    }
    
    let totalN3 = 0, totalN4 = 0;
    dependenciasData.forEach(dep => {
        const alertas = dep.alertas || {};
        totalN3 += alertas.total_n3 || 0;
        totalN4 += alertas.total_n4 || 0;
    });
    
    window.chartInstances.tablasChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Tabla N3', 'Tabla N4'],
            datasets: [{
                label: 'Total de Anomalías',
                data: [totalN3, totalN4],
                backgroundColor: [
                    'rgba(255, 152, 0, 0.8)',
                    'rgba(244, 67, 54, 0.8)'
                ],
                borderColor: [
                    '#ff9800',
                    '#f44336'
                ],
                borderWidth: 2,
                borderRadius: 8,
                barThickness: 60
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    padding: 12,
                    callbacks: {
                        label: function(context) {
                            return `Anomalías: ${context.parsed.y}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: '#64748b',
                        font: { size: 11 },
                        stepSize: 1
                    },
                    grid: {
                        color: '#e5e7eb',
                        drawBorder: false
                    }
                },
                x: {
                    ticks: {
                        color: '#64748b',
                        font: { size: 12, weight: '600' }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// Gráfico de Top 10 Dependencias
function initTopDependenciasChart() {
    const ctx = document.getElementById('topDependenciasChart');
    if (!ctx) {
        console.warn('Canvas topDependenciasChart no encontrado');
        return;
    }
    
    // Ordenar dependencias por total de alertas
    const sortedDeps = [...dependenciasData]
        .filter(dep => (dep.alertas?.total || 0) > 0)
        .sort((a, b) => (b.alertas?.total || 0) - (a.alertas?.total || 0))
        .slice(0, 10);
    
    const labels = sortedDeps.map(dep => {
        const nombre = dep.nombre || 'Sin nombre';
        return nombre.length > 20 ? nombre.substring(0, 20) + '...' : nombre;
    });
    const data = sortedDeps.map(dep => dep.alertas?.total || 0);
    const colors = sortedDeps.map(dep => {
        const alertas = dep.alertas || {};
        if (alertas.nivel_4 > 0) return 'rgba(244, 67, 54, 0.8)';
        if (alertas.nivel_3 > 0) return 'rgba(255, 152, 0, 0.8)';
        if (alertas.nivel_2 > 0) return 'rgba(33, 150, 243, 0.8)';
        return 'rgba(76, 175, 80, 0.8)';
    });
    
    window.chartInstances.topDependenciasChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Total Alertas',
                data: data,
                backgroundColor: colors,
                borderColor: colors.map(c => c.replace('0.8', '1')),
                borderWidth: 2,
                borderRadius: 6
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    padding: 12,
                    callbacks: {
                        title: function(context) {
                            const index = context[0].dataIndex;
                            return sortedDeps[index]?.nombre || '';
                        },
                        label: function(context) {
                            const index = context.dataIndex;
                            const dep = sortedDeps[index];
                            const alertas = dep?.alertas || {};
                            return [
                                `Total: ${context.parsed.x}`,
                                `N1: ${alertas.nivel_1 || 0} | N2: ${alertas.nivel_2 || 0}`,
                                `N3: ${alertas.nivel_3 || 0} | N4: ${alertas.nivel_4 || 0}`
                            ];
                        }
                    }
                }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        color: '#64748b',
                        font: { size: 10 }
                    },
                    grid: {
                        color: '#e5e7eb',
                        drawBorder: false
                    }
                },
                y: {
                    ticks: {
                        color: '#64748b',
                        font: { size: 10 }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// Gráfico comparativo por niveles y tablas
function initComparativaChart() {
    const ctx = document.getElementById('comparativaChart');
    if (!ctx) {
        console.warn('Canvas comparativaChart no encontrado');
        return;
    }
    
    // Agrupar por nivel y tabla
    let n1_n3 = 0, n1_n4 = 0, n2_n3 = 0, n2_n4 = 0, n3_n3 = 0, n3_n4 = 0, n4_n3 = 0, n4_n4 = 0;
    
    dependenciasData.forEach(dep => {
        const alertas = dep.alertas || {};
        const detalle = alertas.detalle || [];
        
        detalle.forEach(alerta => {
            const nivel = alerta.nivel_info?.nivel || 1;
            const tabla = alerta.tabla_origen || 'n4';
            
            if (nivel === 1 && tabla === 'n3') n1_n3++;
            else if (nivel === 1 && tabla === 'n4') n1_n4++;
            else if (nivel === 2 && tabla === 'n3') n2_n3++;
            else if (nivel === 2 && tabla === 'n4') n2_n4++;
            else if (nivel === 3 && tabla === 'n3') n3_n3++;
            else if (nivel === 3 && tabla === 'n4') n3_n4++;
            else if (nivel === 4 && tabla === 'n3') n4_n3++;
            else if (nivel === 4 && tabla === 'n4') n4_n4++;
        });
    });
    
    window.chartInstances.comparativaChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Nivel 1', 'Nivel 2', 'Nivel 3', 'Nivel 4'],
            datasets: [
                {
                    label: 'Tabla N3',
                    data: [n1_n3, n2_n3, n3_n3, n4_n3],
                    backgroundColor: 'rgba(255, 152, 0, 0.7)',
                    borderColor: '#ff9800',
                    borderWidth: 2
                },
                {
                    label: 'Tabla N4',
                    data: [n1_n4, n2_n4, n3_n4, n4_n4],
                    backgroundColor: 'rgba(244, 67, 54, 0.7)',
                    borderColor: '#f44336',
                    borderWidth: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        padding: 15,
                        font: { size: 12, weight: '500' },
                        color: '#374151',
                        usePointStyle: true
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    padding: 12
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    stacked: false,
                    ticks: {
                        color: '#64748b',
                        font: { size: 11 }
                    },
                    grid: {
                        color: '#e5e7eb',
                        drawBorder: false
                    }
                },
                x: {
                    ticks: {
                        color: '#64748b',
                        font: { size: 12, weight: '600' }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// Gráfico de distribución geográfica
function initGeograficaChart() {
    const ctx = document.getElementById('geograficaChart');
    if (!ctx) {
        console.warn('Canvas geograficaChart no encontrado');
        return;
    }
    
    // Agrupar por ciudad/estado
    const geografico = {};
    dependenciasData.forEach(dep => {
        const ciudad = dep.ciudad || dep.estado || 'Sin ubicación';
        if (!geografico[ciudad]) {
            geografico[ciudad] = 0;
        }
        geografico[ciudad] += dep.alertas?.total || 0;
    });
    
    const sorted = Object.entries(geografico)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8);
    
    window.chartInstances.geograficaChart = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: sorted.map(([ciudad]) => ciudad),
            datasets: [{
                data: sorted.map(([, total]) => total),
                backgroundColor: [
                    'rgba(76, 175, 80, 0.8)',
                    'rgba(33, 150, 243, 0.8)',
                    'rgba(255, 152, 0, 0.8)',
                    'rgba(244, 67, 54, 0.8)',
                    'rgba(156, 39, 176, 0.8)',
                    'rgba(0, 188, 212, 0.8)',
                    'rgba(255, 87, 34, 0.8)',
                    'rgba(121, 85, 72, 0.8)'
                ],
                borderColor: '#fff',
                borderWidth: 2,
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        padding: 10,
                        font: { size: 11 },
                        color: '#374151',
                        usePointStyle: true
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    padding: 12,
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

// Actualizar indicadores
function updateIndicators() {
    const totalAlertas = dependenciasData.reduce((sum, dep) => sum + (dep.alertas?.total || 0), 0);
    const totalDependencias = dependenciasData.filter(dep => (dep.alertas?.total || 0) > 0).length;
    const totalCriticas = dependenciasData.reduce((sum, dep) => sum + (dep.alertas?.nivel_4 || 0), 0);
    const tasaAlerta = dependenciasData.length > 0 ? 
        ((totalDependencias / dependenciasData.length) * 100).toFixed(1) : 0;
    
    const totalRegistrosEl = document.getElementById('totalRegistros');
    if (totalRegistrosEl) totalRegistrosEl.textContent = totalAlertas.toLocaleString();
    
    const totalPuestosEl = document.getElementById('totalPuestos');
    if (totalPuestosEl) totalPuestosEl.textContent = totalDependencias;
    
    const totalOutliersEl = document.getElementById('totalOutliers');
    if (totalOutliersEl) totalOutliersEl.textContent = totalCriticas;
    
    const totalPaisesEl = document.getElementById('totalPaises');
    if (totalPaisesEl) totalPaisesEl.textContent = tasaAlerta + '%';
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
                label: 'Anomalías',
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

// Gráfico de líneas del panel inferior
function initLineChart() {
    const ctx = document.getElementById('lineChart');
    if (!ctx) return;
    
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio'],
            datasets: [{
                label: 'Flujo Migratorio',
                data: [1200, 1900, 3000, 5000, 2000, 3000],
                borderColor: '#1e3a8a',
                backgroundColor: 'rgba(30, 58, 138, 0.1)',
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#374151'
                    }
                }
            },
            scales: {
                y: {
                    ticks: {
                        color: '#374151'
                    },
                    grid: {
                        color: '#e5e7eb'
                    }
                },
                x: {
                    ticks: {
                        color: '#374151'
                    },
                    grid: {
                        color: '#e5e7eb'
                    }
                }
            }
        }
    });
}

// Gráfico de barras del panel inferior
function initBarChart() {
    const ctx = document.getElementById('barChart');
    if (!ctx) return;
    
    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Entrada', 'Salida', 'Tránsito'],
            datasets: [{
                label: 'Alertas por Tipo',
                data: [45, 32, 12],
                backgroundColor: ['#1e3a8a', '#3b82f6', '#60a5fa'],
                borderColor: ['#1e40af', '#2563eb', '#3b82f6'],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#374151'
                    }
                }
            },
            scales: {
                y: {
                    ticks: {
                        color: '#374151'
                    },
                    grid: {
                        color: '#e5e7eb'
                    }
                },
                x: {
                    ticks: {
                        color: '#374151'
                    },
                    grid: {
                        color: '#e5e7eb'
                    }
                }
            }
        }
    });
}

// Inicializar botones de control
function initControlButtons() {
    const wolfButton = document.getElementById('wolfButton');
    
    if (wolfButton) {
        wolfButton.addEventListener('click', toggleWolfButton);
    }
    
    // Agregar event listeners a los botones de color por data-level
    document.querySelectorAll('.color-button[data-level]').forEach(button => {
        button.addEventListener('click', function() {
            const level = this.getAttribute('data-level');
            selectAlertLevel(level);
        });
    });
}

// Alternar botón del lobo
function toggleWolfButton() {
    const wolfButton = document.getElementById('wolfButton');
    if (wolfButton) {
        wolfButton.classList.toggle('active');
        // Recargar alertas cuando se activa/desactiva el modo lobo
        loadDependenciasConAlertas(true);
    }
}

// Seleccionar nivel de anomalía
function selectAlertLevel(level) {
    selectedAlertLevel = parseInt(level);
    
    // Remover clase active de todos los botones de color
    document.querySelectorAll('.color-button').forEach(btn => btn.classList.remove('active'));
    
    // Activar el botón seleccionado
    const levelButton = document.querySelector(`.color-button[data-level="${level}"]`);
    if (levelButton) {
        levelButton.classList.add('active');
    }
    
    // Recargar alertas con el nivel seleccionado
    loadDependenciasConAlertas(true);
}

// Filtrar alertas por nivel (ahora se hace en loadDependenciasConAlertas)
function filterAlertsByLevel(level) {
    selectedAlertLevel = parseInt(level);
    loadDependenciasConAlertas(true);
}

// Inicializar sidebar
function initSidebar() {
    const toggleBtn = document.getElementById('toggleSidebarBtn');
    const sidebar = document.getElementById('sidebar');
    const closeBtn = document.getElementById('toggleSidebar');
    
    if (toggleBtn) {
        toggleBtn.addEventListener('click', function() {
            sidebar.classList.add('show');
        });
    }
    
    if (closeBtn) {
        closeBtn.addEventListener('click', function() {
            sidebar.classList.remove('show');
        });
    }
}

// Inicializar panel inferior
function initBottomPanel() {
    const toggleBtn = document.getElementById('toggleBottomPanel');
    const panelHeader = document.querySelector('.panel-header');
    const bottomPanel = document.getElementById('bottomPanel');
    const icon = document.getElementById('bottomPanelIcon');
    
    // Asegurar que el panel esté colapsado por defecto
    if (bottomPanel) {
        bottomPanel.classList.add('collapsed');
        bottomPanel.classList.remove('expanded');
    }
    
    // Configurar ícono inicial
    if (icon) {
        icon.classList.remove('fa-chevron-up');
        icon.classList.add('fa-chevron-down');
    }
    
    if (toggleBtn) {
        toggleBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            toggleBottomPanel();
        });
    }
    
    if (panelHeader) {
        panelHeader.addEventListener('click', function() {
            toggleBottomPanel();
        });
    }
}

// Alternar panel inferior
function toggleBottomPanel() {
    const bottomPanel = document.getElementById('bottomPanel');
    const icon = document.getElementById('bottomPanelIcon');
    
    bottomPanelCollapsed = !bottomPanelCollapsed;
    
    if (bottomPanelCollapsed) {
        bottomPanel.classList.add('collapsed');
        bottomPanel.classList.remove('expanded');
        icon.classList.remove('fa-chevron-up');
        icon.classList.add('fa-chevron-down');
    } else {
        bottomPanel.classList.remove('collapsed');
        bottomPanel.classList.add('expanded');
        icon.classList.remove('fa-chevron-down');
        icon.classList.add('fa-chevron-up');
    }
}

// Inicializar dropdown de usuario
function initUserDropdown() {
    const profileAction = document.getElementById('profileAction');
    const changePasswordAction = document.getElementById('changePasswordAction');
    const logoutAction = document.getElementById('logoutAction');
    
    if (profileAction) {
        profileAction.addEventListener('click', function(e) {
            e.preventDefault();
            showProfileModal(e);
        });
    }
    if (changePasswordAction) {
        changePasswordAction.addEventListener('click', function(e) {
            e.preventDefault();
            showChangePasswordModal(e);
        });
    }
    if (logoutAction) {
        logoutAction.addEventListener('click', function(e) {
            e.preventDefault();
            confirmLogout(e);
        });
    }
}

// Mostrar modal de perfil
function showProfileModal(e) {
    if (e) e.preventDefault();
    
    // Obtener datos del usuario desde el JSON oculto
    let userData = {
        full_name: 'Usuario',
        username: 'usuario',
        email: 'N/A',
        numero_empleado: 'N/A',
        puesto_control: 'N/A',
        dependencia: 'N/A'
    };
    
    try {
        const userDataElement = document.getElementById('userData');
        if (userDataElement) {
            userData = JSON.parse(userDataElement.textContent);
        }
    } catch (err) {
        console.warn('No se pudieron obtener los datos del usuario:', err);
        // Intentar obtener desde el DOM
        const userNameEl = document.querySelector('.user-name');
        if (userNameEl) {
            userData.full_name = userNameEl.textContent.trim();
            userData.username = userNameEl.textContent.trim();
        }
    }
    
    // Crear modal personalizado para perfil (igual que en dashboard.js - sin Bootstrap para evitar conflictos con ArcGIS)
    const modalHtml = `
        <div class="custom-modal" id="profileModal">
            <div class="custom-modal-content">
                <div class="custom-modal-header">
                    <h5>
                        <i class="fas fa-user-edit"></i> Mi Perfil
                    </h5>
                    <button type="button" class="custom-modal-close" onclick="closeModal('profileModal')">&times;</button>
                </div>
                <div class="custom-modal-body">
                    <div class="profile-info">
                        <div class="mb-3">
                            <label class="form-label">Nombre Completo</label>
                            <input type="text" class="form-control" value="${userData.full_name || document.querySelector('.user-name')?.textContent || 'N/A'}" readonly>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">Usuario</label>
                            <input type="text" class="form-control" value="${userData.username || document.querySelector('.user-name')?.textContent || 'N/A'}" readonly>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">Email</label>
                            <input type="email" class="form-control" value="${userData.email || 'usuario@migraciones.gob.pe'}" readonly>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">Dependencia</label>
                            <input type="text" class="form-control" value="${userData.dependencia || 'Oficina Principal Lima'}" readonly>
                        </div>
                    </div>
                </div>
                <div class="custom-modal-footer">
                    <button type="button" class="custom-modal-btn custom-modal-btn-secondary" onclick="closeModal('profileModal')">Cerrar</button>
                    <button type="button" class="custom-modal-btn custom-modal-btn-primary">Editar Perfil</button>
                </div>
            </div>
        </div>
    `;
    
    // Remover modal anterior si existe
    const existingModal = document.getElementById('profileModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Agregar nuevo modal
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // Mostrar modal
    const modalElement = document.getElementById('profileModal');
    if (modalElement) {
        setTimeout(() => {
            modalElement.classList.add('show');
        }, 10);
        
        // Cerrar al hacer clic fuera del modal
        modalElement.addEventListener('click', function(e) {
            if (e.target === modalElement) {
                closeModal('profileModal');
            }
        });
    }
}

// Mostrar modal de cambio de contraseña
function showChangePasswordModal(e) {
    if (e) e.preventDefault();
    
    const modalHtml = `
        <div class="custom-modal" id="changePasswordModal">
            <div class="custom-modal-content">
                <div class="custom-modal-header">
                    <h5>
                        <i class="fas fa-key"></i> Cambiar Contraseña
                    </h5>
                    <button type="button" class="custom-modal-close" onclick="closeModal('changePasswordModal')">&times;</button>
                </div>
                <div class="custom-modal-body">
                    <form id="changePasswordForm">
                        <div class="mb-3">
                            <label class="form-label">Contraseña Actual</label>
                            <input type="password" class="form-control" id="currentPassword" required>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">Nueva Contraseña</label>
                            <input type="password" class="form-control" id="newPassword" required>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">Confirmar Nueva Contraseña</label>
                            <input type="password" class="form-control" id="confirmPassword" required>
                        </div>
                        <div id="passwordError" class="custom-alert custom-alert-danger"></div>
                    </form>
                </div>
                <div class="custom-modal-footer">
                    <button type="button" class="custom-modal-btn custom-modal-btn-secondary" onclick="closeModal('changePasswordModal')">Cancelar</button>
                    <button type="button" class="custom-modal-btn custom-modal-btn-primary" onclick="submitPasswordChange()">Cambiar Contraseña</button>
                </div>
            </div>
        </div>
    `;
    
    // Remover modal anterior si existe
    const existingModal = document.getElementById('changePasswordModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Agregar nuevo modal
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // Mostrar modal
    const modalElement = document.getElementById('changePasswordModal');
    if (modalElement) {
        setTimeout(() => {
            modalElement.classList.add('show');
        }, 10);
        
        // Cerrar al hacer clic fuera del modal
        modalElement.addEventListener('click', function(e) {
            if (e.target === modalElement) {
                closeModal('changePasswordModal');
            }
        });
    }
}

// Función para cerrar modales
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => {
            modal.remove();
        }, 300);
    }
}

// Función para enviar cambio de contraseña
function submitPasswordChange() {
    const currentPasswordEl = document.getElementById('currentPassword');
    const newPasswordEl = document.getElementById('newPassword');
    const confirmPasswordEl = document.getElementById('confirmPassword');
    const errorDiv = document.getElementById('passwordError');
    
    if (!currentPasswordEl || !newPasswordEl || !confirmPasswordEl) {
        return;
    }
    
    const currentPassword = currentPasswordEl.value;
    const newPassword = newPasswordEl.value;
    const confirmPassword = confirmPasswordEl.value;
    
    // Validaciones básicas en el cliente
    if (!currentPassword || !newPassword || !confirmPassword) {
        if (errorDiv) {
            errorDiv.textContent = 'Por favor complete todos los campos';
            errorDiv.style.display = 'block';
        }
        return;
    }
    
    if (newPassword !== confirmPassword) {
        if (errorDiv) {
            errorDiv.textContent = 'Las contraseñas no coinciden';
            errorDiv.style.display = 'block';
        }
        return;
    }
    
    if (newPassword.length < 8) {
        if (errorDiv) {
            errorDiv.textContent = 'La nueva contraseña debe tener al menos 8 caracteres';
            errorDiv.style.display = 'block';
        }
        return;
    }
    
    // Ocultar error anterior
    if (errorDiv) {
        errorDiv.style.display = 'none';
    }
    
    // Deshabilitar botones mientras se procesa
    const submitBtn = document.querySelector('#changePasswordModal .custom-modal-btn-primary');
    const cancelBtn = document.querySelector('#changePasswordModal .custom-modal-btn-secondary');
    if (submitBtn) submitBtn.disabled = true;
    if (cancelBtn) cancelBtn.disabled = true;
    
    // Obtener el token CSRF
    const csrftoken = getCookie('csrftoken');
    
    // Hacer llamada AJAX al backend
    fetch('/api/cambiar-contraseña/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrftoken
        },
        body: JSON.stringify({
            current_password: currentPassword,
            new_password: newPassword,
            confirm_password: confirmPassword
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            // Mostrar mensaje de éxito
            alert('Contraseña cambiada exitosamente');
            // Limpiar formulario
            currentPasswordEl.value = '';
            newPasswordEl.value = '';
            confirmPasswordEl.value = '';
            // Cerrar modal
            closeModal('changePasswordModal');
        } else {
            // Mostrar error
            if (errorDiv) {
                errorDiv.textContent = data.error || 'Error al cambiar la contraseña';
                errorDiv.style.display = 'block';
            }
            // Rehabilitar botones
            if (submitBtn) submitBtn.disabled = false;
            if (cancelBtn) cancelBtn.disabled = false;
        }
    })
    .catch(error => {
        console.error('Error:', error);
        if (errorDiv) {
            errorDiv.textContent = 'Error de conexión. Por favor intente nuevamente.';
            errorDiv.style.display = 'block';
        }
        // Rehabilitar botones
        if (submitBtn) submitBtn.disabled = false;
        if (cancelBtn) cancelBtn.disabled = false;
    });
}

// Función auxiliar para obtener el token CSRF
function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

// Confirmar logout
function confirmLogout(e) {
    if (e) e.preventDefault();
    
    if (confirm('¿Está seguro que desea cerrar sesión?')) {
        window.location.href = '/logout/';
    }
}

// Hacer funciones disponibles globalmente
window.showProfileModal = showProfileModal;
window.showChangePasswordModal = showChangePasswordModal;
window.closeModal = closeModal;
window.submitPasswordChange = submitPasswordChange;

// Inicializar filtros
function initFilters() {
    // Event listeners para todos los filtros
    const filters = ['tipoFlujo', 'dependencia', 'edadSexo', 'fechas', 'calendarios', 'pais', 'estado', 'dependencia2'];
    
    filters.forEach(filterId => {
        const element = document.getElementById(filterId);
        if (element) {
            element.addEventListener('change', aplicarFiltros);
        }
    });
}

// Aplicar filtros
function aplicarFiltros() {
    const filtros = {
        tipoFlujo: document.getElementById('tipoFlujo')?.value || '',
        dependencia: document.getElementById('dependencia')?.value || '',
        edadSexo: document.getElementById('edadSexo')?.value || '',
        pais: document.getElementById('pais')?.value || '',
        estado: document.getElementById('estado')?.value || '',
        dependencia2: document.getElementById('dependencia2')?.value || '',
        alertLevel: selectedAlertLevel
    };
    
    console.log('Aplicando filtros:', filtros);
    
    // Construir URL con filtros - usar nivel_min y tablas seleccionadas
    const incluirN3 = document.getElementById('toggleN3')?.checked !== false;
    const incluirN4 = document.getElementById('toggleN4')?.checked !== false;
    
    // Obtener niveles activos
    const nivel1 = document.getElementById('toggleYellowAlert')?.checked !== false;
    const nivel2 = document.getElementById('toggleOrangeAlert')?.checked !== false;
    const nivel3 = document.getElementById('toggleRedAlert')?.checked !== false;
    const nivel4 = document.getElementById('togglePurpleAlert')?.checked !== false;
    
    let nivelMin = 1;
    let nivelMax = null;
    
    if (nivel1) nivelMin = 1;
    if (nivel2 && !nivel1) nivelMin = 2;
    if (nivel3 && !nivel1 && !nivel2) nivelMin = 3;
    if (nivel4 && !nivel1 && !nivel2 && !nivel3) nivelMin = 4;
    
    if (nivel4) nivelMax = 4;
    else if (nivel3) nivelMax = 3;
    else if (nivel2) nivelMax = 2;
    else if (nivel1) nivelMax = 1;
    
    let url = `/api/datos-mapa/?nivel_min=${nivelMin}`;
    if (nivelMax) url += `&nivel_max=${nivelMax}`;
    if (!incluirN3) url += `&incluir_n3=false`;
    if (!incluirN4) url += `&incluir_n4=false`;
    
    if (filtros.dependencia) {
        url += `&dependencia=${filtros.dependencia}`;
    }
    if (filtros.estado) {
        url += `&estado=${filtros.estado}`;
    }
    
    // Recargar datos con filtros
    fetch(url)
        .then(response => response.json())
        .then(data => {
            dependenciasData = data.dependencias;
            createAlertLayer();
            updateAlertsList();
            updateStatistics();
            
            // Aplicar filtros guardados después de recrear la capa
            setTimeout(() => {
                // Restaurar estado de los controles
                const toggleVerde = document.getElementById('toggleVerdeAlert');
                const toggleAmbar = document.getElementById('toggleAmbarAlert');
                const toggleRojo = document.getElementById('toggleRojoAlert');
                
                if (toggleVerde) toggleVerde.checked = alertFiltersState.verde;
                if (toggleAmbar) toggleAmbar.checked = alertFiltersState.ambar;
                if (toggleRojo) toggleRojo.checked = alertFiltersState.rojo;
                
                // Aplicar filtros
                if (typeof filterMarkersByRiskLevel === 'function' && alertLayer) {
                    filterMarkersByRiskLevel();
                }
            }, 300);
        })
        .catch(error => {
            console.error('Error al aplicar filtros:', error);
        });
}

// Limpiar filtros
function limpiarFiltros() {
    document.getElementById('tipoFlujo').value = '';
    document.getElementById('dependencia').value = '';
    document.getElementById('edadSexo').value = '';
    document.getElementById('pais').value = '';
    document.getElementById('estado').value = '';
    document.getElementById('dependencia2').value = '';
    
    // Limpiar botones de color
    document.querySelectorAll('.color-button').forEach(btn => btn.classList.remove('active'));
    selectedAlertLevel = null;
    
    // Recargar datos
    loadAlertsList();
}

// Actualizar estadísticas (función antigua - usar updateStatistics() en su lugar)
function actualizarEstadisticas() {
    // Esta función usa datos antiguos - usar updateStatistics() que usa dependenciasData
    updateStatistics();
}

// Mostrar notificación de éxito
function showSuccess(message) {
    // Implementar notificación de éxito
    console.log('Éxito:', message);
}

// Mostrar notificación de error
function showError(message) {
    // Implementar notificación de error
    console.log('Error:', message);
}

// Cargar silueta verde de Perú
function loadSiluetaPeru() {
    require([
        "esri/layers/GeoJSONLayer",
        "esri/symbols/SimpleFillSymbol",
        "esri/symbols/SimpleLineSymbol",
        "esri/Color"
    ], function(GeoJSONLayer, SimpleFillSymbol, SimpleLineSymbol, Color) {
        
        // Remover capa anterior si existe
        if (peruLayer) {
            map.layers.remove(peruLayer);
            peruLayer = null;
        }
        
        // Crear símbolo verde para el contorno de Perú
        // Solo borde exterior - usar relleno transparente y outline verde
        const fillSymbol = new SimpleFillSymbol({
            color: [76, 175, 80, 0], // Sin relleno (completamente transparente)
            outline: new SimpleLineSymbol({
                color: [76, 175, 80, 1], // Verde sólido para el borde
                width: 2,
                style: "solid"
            })
        });
        
        // Crear renderer simple que aplicará el mismo símbolo a todos los features
        const renderer = {
            type: "simple",
            symbol: fillSymbol
        };
        
        // Crear capa GeoJSON desde el endpoint de Django
        const geojsonUrl = "/api/geojson/departamentos/";
        
        peruLayer = new GeoJSONLayer({
            url: geojsonUrl,
            title: "Silueta de Perú",
            renderer: renderer,
            opacity: 0.6
        });
        
        // Agregar la capa al mapa (al principio para que quede debajo de otros elementos)
        map.add(peruLayer, 0);
        
        // Manejar errores de carga
        peruLayer.when(() => {
            console.log("Silueta verde de Perú cargada correctamente desde:", geojsonUrl);
        }).catch((error) => {
            console.error("Error al cargar silueta de Perú desde:", geojsonUrl, error);
            // Remover capa si falla
            if (peruLayer) {
                map.layers.remove(peruLayer);
                peruLayer = null;
            }
        });
    });
}

// ELIMINADO: Datos hardcodeados de puestos fronterizos
// Ahora todos los puntos vienen de la API /api/datos-mapa/ que usa dependencias.csv
// Los datos oficiales se obtienen desde el backend que lee dependencias.csv
// const puestosFronterizos = [ ... ]; // ELIMINADO - usar datos del CSV

// Variable para la capa de anomalías fronterizas
let alertasFronterizasLayer = null;
let animationInterval = null;
let peruLayer = null;

// DESHABILITADO: Esta función usaba datos hardcodeados
// Ahora todos los puntos vienen de la API /api/datos-mapa/ que usa dependencias.csv
function loadAlertasFronterizas() {
    console.log('⚠️ loadAlertasFronterizas() está deshabilitada - usando datos oficiales del CSV desde la API');
    return; // Salir inmediatamente - no usar datos hardcodeados
    
    // CÓDIGO COMENTADO - Usaba datos hardcodeados
    // Todo el código siguiente está comentado porque usaba datos hardcodeados
    /*
    require([
        "esri/Graphic",
        "esri/layers/GraphicsLayer",
        "esri/symbols/SimpleMarkerSymbol",
        "esri/geometry/Point",
        "esri/Color",
        "esri/PopupTemplate",
        "esri/core/reactiveUtils"
    ], function(Graphic, GraphicsLayer, SimpleMarkerSymbol, Point, Color, PopupTemplate, reactiveUtils) {
        
        // Remover capa anterior si existe
        if (alertasFronterizasLayer) {
            map.layers.remove(alertasFronterizasLayer);
            alertasFronterizasLayer = null;
        }
        
        // Detener animación anterior
        if (animationInterval) {
            clearInterval(animationInterval);
            animationInterval = null;
        }
        
        // Crear nueva capa de gráficos
        alertasFronterizasLayer = new GraphicsLayer({
            title: "Anomalías Fronterizas",
            listMode: "hide",
            popupEnabled: true  // Asegurar que los popups estén habilitados
        });
        
        map.add(alertasFronterizasLayer);
        
        // Asegurar que el popup del mapView esté habilitado
        if (mapView && mapView.popup) {
            mapView.popup.autoOpenEnabled = true;
            mapView.popup.autoCloseEnabled = true;
            mapView.popup.dockEnabled = false;
            console.log('✅ Popup del mapa configurado correctamente');
        }
        
        // Crear template para popup con diseño mejorado y botón funcional
        const popupTemplate = new PopupTemplate({
            title: "🚨 Alerta de Anomalías Detectadas",
            content: function(graphic) {
                try {
                    console.log('🔍 Generando contenido del popup para:', graphic);
                    // El graphic puede venir de diferentes formas, intentar todas las posibilidades
                    let attrs = {};
                    
                    // Primero intentar obtener del popup actual (más confiable)
                    if (mapView && mapView.popup && mapView.popup.selectedFeature) {
                        const selectedGraphic = mapView.popup.selectedFeature;
                        if (selectedGraphic && selectedGraphic.attributes) {
                            attrs = selectedGraphic.attributes;
                            console.log('✅ Atributos obtenidos del selectedFeature:', attrs);
                        }
                    }
                    
                    // Si no se obtuvieron, intentar del parámetro graphic
                    if (!attrs || Object.keys(attrs).length === 0) {
                        if (graphic) {
                            if (graphic.attributes) {
                                attrs = graphic.attributes;
                            } else if (graphic.graphic && graphic.graphic.attributes) {
                                attrs = graphic.graphic.attributes;
                            } else if (typeof graphic === 'object' && !graphic.attributes) {
                                // Puede que el graphic sea directamente los atributos
                                attrs = graphic;
                            }
                        }
                    }
                    
                    console.log('📋 Atributos finales del gráfico:', attrs);
                    
                    // Asegurar que siempre tengamos valores válidos (no null ni undefined)
                    const nombre = (attrs.nombre && attrs.nombre !== 'null' && attrs.nombre !== 'undefined') 
                        ? attrs.nombre 
                        : 'Puesto de Control';
                    const codigo = (attrs.codigo && attrs.codigo !== 'null' && attrs.codigo !== 'undefined') 
                        ? attrs.codigo 
                        : 'N/A';
                    const anomalias = (attrs.anomalias && !isNaN(parseInt(attrs.anomalias))) 
                        ? parseInt(attrs.anomalias) 
                        : 0;
                    const fecha = (attrs.fecha && attrs.fecha !== 'null' && attrs.fecha !== 'undefined') 
                        ? attrs.fecha 
                        : new Date().toLocaleDateString('es-ES');
                    
                    // Parsear coordenadas de forma segura
                    let coordenadas = [];
                    try {
                        if (attrs.coordenadas) {
                            if (typeof attrs.coordenadas === 'string') {
                                coordenadas = JSON.parse(attrs.coordenadas);
                            } else if (Array.isArray(attrs.coordenadas)) {
                                coordenadas = attrs.coordenadas;
                            }
                        }
                    } catch (e) {
                        console.warn('Error al parsear coordenadas:', e);
                        coordenadas = [];
                    }
                    
                    // Determinar nivel de alerta basado en anomalías
                    let nivelAlerta = 'Bajo';
                    let colorAlerta = '#4caf50';
                    let iconoAlerta = '⚠️';
                    if (anomalias >= 4) {
                        nivelAlerta = 'Crítico';
                        colorAlerta = '#f44336';
                        iconoAlerta = '🔴';
                    } else if (anomalias >= 3) {
                        nivelAlerta = 'Alto';
                        colorAlerta = '#ff9800';
                        iconoAlerta = '🟠';
                    } else if (anomalias >= 2) {
                        nivelAlerta = 'Medio';
                        colorAlerta = '#ffc107';
                        iconoAlerta = '🟡';
                    }
                    
                    const lat = (coordenadas && coordenadas.length > 1) ? coordenadas[1].toFixed(6) : 'N/A';
                    const lng = (coordenadas && coordenadas.length > 0) ? coordenadas[0].toFixed(6) : 'N/A';
                    
                    // Asegurar que codigo tenga un valor válido para el ID del botón
                    let codigoSeguro = codigo;
                    if (!codigoSeguro || codigoSeguro === 'N/A' || codigoSeguro === 'null' || codigoSeguro === 'undefined' || codigoSeguro === null || codigoSeguro === undefined) {
                        codigoSeguro = `Puesto_${Date.now()}`;
                        console.log('⚠️ Código inválido en popup, usando código temporal:', codigoSeguro);
                    }
                    
                    console.log('✅ Datos procesados para popup:', { nombre, codigo, codigoSeguro, anomalias, fecha, lat, lng, nivelAlerta });
                    console.log('🔍 ID del botón será: btnEnviarCorreo_' + codigoSeguro);
                
                return `
                    <style>
                        .popup-alerta-container {
                            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                            max-width: 400px;
                        }
                        .popup-header {
                            background: linear-gradient(135deg, #ff9800 0%, #f57c00 100%);
                            color: white;
                            padding: 15px;
                            border-radius: 8px 8px 0 0;
                            margin: -15px -15px 15px -15px;
                        }
                        .popup-header h3 {
                            margin: 0;
                            font-size: 16px;
                            font-weight: 600;
                        }
                        .popup-info-grid {
                            display: grid;
                            grid-template-columns: 1fr 1fr;
                            gap: 12px;
                            margin-bottom: 15px;
                        }
                        .popup-info-item {
                            background: #f5f5f5;
                            padding: 10px;
                            border-radius: 6px;
                            border-left: 3px solid #4caf50;
                        }
                        .popup-info-item.full {
                            grid-column: 1 / -1;
                        }
                        .popup-info-label {
                            font-size: 11px;
                            color: #666;
                            text-transform: uppercase;
                            font-weight: 600;
                            margin-bottom: 4px;
                        }
                        .popup-info-value {
                            font-size: 14px;
                            color: #333;
                            font-weight: 500;
                        }
                        .popup-alerta-badge {
                            display: inline-block;
                            padding: 4px 12px;
                            border-radius: 12px;
                            font-size: 12px;
                            font-weight: 600;
                            background: ${colorAlerta};
                            color: white;
                        }
                        .popup-divider {
                            height: 1px;
                            background: linear-gradient(to right, transparent, #ddd, transparent);
                            margin: 20px 0;
                        }
                        .popup-btn-enviar {
                            width: 100%;
                            padding: 16px 24px;
                            background: linear-gradient(135deg, #28a745 0%, #20c997 50%, #28a745 100%);
                            background-size: 200% 100%;
                            color: white;
                            border: 3px solid #1e7e34;
                            border-radius: 12px;
                            font-size: 16px;
                            font-weight: 700;
                            cursor: pointer;
                            transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                            box-shadow: 0 6px 20px rgba(40, 167, 69, 0.4), 
                                        0 0 0 0 rgba(40, 167, 69, 0.2),
                                        inset 0 2px 4px rgba(255, 255, 255, 0.2);
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            gap: 10px;
                            text-transform: uppercase;
                            letter-spacing: 0.5px;
                            position: relative;
                            overflow: hidden;
                            animation: pulse-glow 2s ease-in-out infinite;
                        }
                        .popup-btn-enviar::before {
                            content: '';
                            position: absolute;
                            top: 0;
                            left: -100%;
                            width: 100%;
                            height: 100%;
                            background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent);
                            transition: left 0.5s;
                        }
                        .popup-btn-enviar:hover:not(:disabled):not([data-disabled="true"])::before {
                            left: 100%;
                        }
                        @keyframes pulse-glow {
                            0%, 100% {
                                box-shadow: 0 6px 20px rgba(40, 167, 69, 0.4), 
                                            0 0 0 0 rgba(40, 167, 69, 0.2);
                            }
                            50% {
                                box-shadow: 0 6px 20px rgba(40, 167, 69, 0.6), 
                                            0 0 0 8px rgba(40, 167, 69, 0.1);
                            }
                        }
                        .popup-btn-enviar:hover:not(:disabled):not([data-disabled="true"]) {
                            background-position: 100% 0;
                            transform: translateY(-3px) scale(1.02);
                            box-shadow: 0 8px 25px rgba(40, 167, 69, 0.5), 
                                        0 0 0 0 rgba(40, 167, 69, 0.3),
                                        inset 0 2px 4px rgba(255, 255, 255, 0.3);
                            border-color: #155724;
                        }
                        .popup-btn-enviar:active:not(:disabled):not([data-disabled="true"]) {
                            transform: translateY(-1px) scale(0.98);
                            box-shadow: 0 4px 15px rgba(40, 167, 69, 0.4);
                        }
                        .popup-btn-enviar:disabled,
                        .popup-btn-enviar[data-disabled="true"] {
                            background: #6c757d !important;
                            border-color: #5a6268 !important;
                            cursor: not-allowed !important;
                            transform: none !important;
                            animation: none !important;
                            box-shadow: 0 2px 8px rgba(108, 117, 125, 0.3) !important;
                        }
                        .popup-btn-enviar .popup-icon {
                            font-size: 22px;
                            filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2));
                        }
                        .popup-status {
                            margin-top: 12px;
                            padding: 10px;
                            border-radius: 6px;
                            font-size: 12px;
                            text-align: center;
                            min-height: 20px;
                        }
                        .popup-status.success {
                            background: #e8f5e9;
                            color: #2e7d32;
                            border: 1px solid #4caf50;
                        }
                        .popup-status.error {
                            background: #ffebee;
                            color: #c62828;
                            border: 1px solid #f44336;
                        }
                        .popup-status.loading {
                            background: #e3f2fd;
                            color: #1976d2;
                            border: 1px solid #2196f3;
                        }
                        .popup-icon {
                            font-size: 18px;
                            margin-right: 6px;
                        }
                    </style>
                    <div class="popup-alerta-container">
                        <div class="popup-header">
                            <h3>${iconoAlerta} ${nombre}</h3>
                        </div>
                        
                        <div class="popup-info-grid">
                            <div class="popup-info-item">
                                <div class="popup-info-label">Código</div>
                                <div class="popup-info-value">${codigo}</div>
                            </div>
                            <div class="popup-info-item">
                                <div class="popup-info-label">Nivel de Anomalía</div>
                                <div class="popup-info-value">
                                    <span class="popup-alerta-badge">${nivelAlerta}</span>
                                </div>
                            </div>
                            <div class="popup-info-item full">
                                <div class="popup-info-label">Anomalías Detectadas</div>
                                <div class="popup-info-value" style="font-size: 18px; color: ${colorAlerta}; font-weight: 700;">
                                    ${anomalias} anomalías (Últimos 7 días)
                                </div>
                            </div>
                            <div class="popup-info-item">
                                <div class="popup-info-label">Latitud</div>
                                <div class="popup-info-value">${lat}</div>
                            </div>
                            <div class="popup-info-item">
                                <div class="popup-info-label">Longitud</div>
                                <div class="popup-info-value">${lng}</div>
                            </div>
                            <div class="popup-info-item full">
                                <div class="popup-info-label">Última Actualización</div>
                                <div class="popup-info-value">${fecha}</div>
                            </div>
                        </div>
                        
                        <div class="popup-divider"></div>
                        
                        <div id="btnEnviarCorreo_${codigoSeguro}" 
                                class="popup-btn-enviar"
                                data-nombre="${nombre}"
                                data-codigo="${codigoSeguro}"
                                data-anomalias="${anomalias}"
                                data-coordenadas='${JSON.stringify(coordenadas)}'
                                role="button"
                                tabindex="0"
                                title="Enviar notificación de anomalías por correo electrónico"
                                style="width: 100% !important; padding: 16px 24px !important; background: #28a745 !important; background-image: linear-gradient(135deg, #28a745 0%, #20c997 50%, #28a745 100%) !important; background-size: 200% 100% !important; color: white !important; border: 3px solid #1e7e34 !important; border-radius: 12px !important; font-size: 16px !important; font-weight: 700 !important; cursor: pointer !important; transition: all 0.4s !important; box-shadow: 0 6px 20px rgba(40, 167, 69, 0.4) !important; display: flex !important; align-items: center !important; justify-content: center !important; gap: 10px !important; text-transform: uppercase !important; letter-spacing: 0.5px !important; position: relative !important; overflow: hidden !important; margin-top: 15px !important; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important; box-sizing: border-box !important; text-align: center !important; user-select: none !important;">
                            <span style="font-size: 22px !important; color: white !important; display: inline-block !important;">📧</span>
                            <span style="color: white !important; display: inline-block !important;">Enviar Notificación por Correo</span>
                        </div>
                        
                        <div id="correoStatus_${codigoSeguro}" class="popup-status" style="display: none;"></div>
                    </div>
                `;
                } catch (error) {
                    console.error('❌ Error al generar contenido del popup:', error);
                    return `
                        <div style="padding: 20px; font-family: Arial, sans-serif;">
                            <h3 style="color: #f44336;">Error al cargar datos</h3>
                            <p>No se pudieron cargar los datos de la alerta.</p>
                            <p style="font-size: 12px; color: #666;">Error: ${error.message}</p>
                        </div>
                    `;
                }
            },
            outFields: ["*"]
        });
        
        // DESHABILITADO: Usaba array puestosFronterizos hardcodeado
        // Ahora todos los puntos vienen de la API /api/datos-mapa/ que usa dependencias.csv
        const graphics = [];
        // puestosFronterizos.forEach((puesto, index) => { // COMENTADO - datos hardcodeados
        if (false) { // Nunca se ejecuta - solo para referencia del código anterior
            // Código comentado que usaba puestosFronterizos.forEach
            // Crear símbolo naranja con borde negro
            const symbol = new SimpleMarkerSymbol({
                style: "circle",
                color: [255, 152, 0, 1], // Naranja #ff9800
                size: 16,
                outline: {
                    color: [0, 0, 0, 1], // Borde negro
                    width: 2
                }
            });
            
            // Crear punto
            const point = new Point({
                longitude: puesto.coordenadas[0],
                latitude: puesto.coordenadas[1],
                spatialReference: { wkid: 4326 }
            });
            
            // Crear gráfico con coordenadas en los atributos para el correo
            const anomalias = Math.floor(Math.random() * 3) + 2; // 2-4 anomalías
            const graphic = new Graphic({
                geometry: point,
                symbol: symbol,
                attributes: {
                    nombre: puesto.nombre,
                    codigo: puesto.codigo,
                    anomalias: anomalias,
                    fecha: new Date().toLocaleDateString('es-ES'),
                    coordenadas: JSON.stringify(puesto.coordenadas) // Convertir a string para el popup
                },
                popupTemplate: popupTemplate
            });
            
            graphics.push(graphic);
        });
        
        // Agregar gráficos a la capa
        alertasFronterizasLayer.addMany(graphics);
        
        // Verificar que los gráficos tengan popup template
        console.log('📊 Gráficos creados:', graphics.length);
        graphics.forEach((g, idx) => {
            console.log(`  Gráfico ${idx + 1}:`, {
                tienePopupTemplate: !!g.popupTemplate,
                atributos: g.attributes,
                geometria: g.geometry
            });
        });
        
        // Iniciar animación de parpadeo
        startBlinkingAnimation();
        
        // Agregar listener para verificar clicks en los gráficos
        mapView.on("click", function(event) {
            mapView.hitTest(event).then(function(response) {
                if (response.results.length > 0) {
                    const result = response.results[0];
                    if (result.graphic && result.graphic.layer === alertasFronterizasLayer) {
                        console.log('🖱️ Click detectado en alerta fronteriza:', result.graphic.attributes);
                        // El popup debería abrirse automáticamente, pero forzamos si es necesario
                        if (result.graphic.popupTemplate) {
                            mapView.popup.open({
                                features: [result.graphic],
                                location: event.mapPoint
                            });
                        }
                    }
                }
            });
        });
        
        // Agregar event listener para los botones de correo cuando se abre el popup
        // Usar reactiveUtils.watch() en lugar de popup.watch() para compatibilidad con versiones recientes
        if (mapView && mapView.popup) {
            // Observar cambios en la visibilidad del popup usando reactiveUtils
            reactiveUtils.watch(
                () => mapView.popup.visible,
                (visible) => {
                    if (visible) {
                        console.log('👁️ Popup visible - configurando botones');
                        // Esperar a que el popup se renderice completamente
                        setTimeout(() => {
                            setupPopupButtons();
                        }, 300);
                        // Reintentar después de más tiempo por si acaso
                        setTimeout(() => {
                            setupPopupButtons();
                        }, 600);
                        setTimeout(() => {
                            setupPopupButtons();
                        }, 1000);
                    }
                }
            );
            
            // Observar cambios en selectedFeature usando reactiveUtils
            reactiveUtils.watch(
                () => mapView.popup.selectedFeature,
                (feature) => {
                    if (feature) {
                        console.log('📌 Feature seleccionado en popup:', feature);
                        setTimeout(() => {
                            setupPopupButtons();
                        }, 300);
                        setTimeout(() => {
                            setupPopupButtons();
                        }, 600);
                    }
                }
            );
            
            // Escuchar eventos del MapView relacionados con el popup (no usar popup.on directamente)
            // Usar reactiveUtils para observar cambios en el popup
            reactiveUtils.watch(
                () => mapView.popup.visible,
                (visible) => {
                    if (visible) {
                        console.log('📂 Popup visible detectado - configurando botones');
                        setTimeout(() => {
                            setupPopupButtons();
                        }, 300);
                        setTimeout(() => {
                            setupPopupButtons();
                        }, 600);
                        setTimeout(() => {
                            setupPopupButtons();
                        }, 1000);
                    }
                }
            );
            
            // Observar cuando cambia el selectedFeature (cuando se selecciona un gráfico)
            reactiveUtils.watch(
                () => mapView.popup.selectedFeature,
                (feature) => {
                    if (feature) {
                        console.log('📌 Feature seleccionado detectado - configurando botones');
                        setTimeout(() => {
                            setupPopupButtons();
                        }, 300);
                        setTimeout(() => {
                            setupPopupButtons();
                        }, 600);
                    }
                }
            );
        }
        
        // Código comentado que usaba datos hardcodeados
        // console.log(`✅ Se agregaron ${graphics.length} alertas naranjas en puestos fronterizos`);
        // console.log('✅ Alertas visibles en el mapa con animación de parpadeo');
        // console.log('✅ Botones de correo configurados para aparecer en los popups');
    }); // Fin del require comentado
    */ // Fin del bloque comentado
}

// Función para animar el parpadeo de los marcadores
function startBlinkingAnimation() {
    if (!alertasFronterizasLayer) return;
    
    let isVisible = true;
    const blinkSpeed = 800; // Milisegundos entre parpadeos
    
    animationInterval = setInterval(() => {
        if (!alertasFronterizasLayer || !mapView) return;
        
        require([
            "esri/symbols/SimpleMarkerSymbol",
            "esri/Color"
        ], function(SimpleMarkerSymbol, Color) {
            // Alternar visibilidad cambiando la opacidad
            const newOpacity = isVisible ? 0.3 : 1.0;
            isVisible = !isVisible;
            
            // Actualizar símbolos de todos los gráficos
            alertasFronterizasLayer.graphics.forEach(graphic => {
                const currentSymbol = graphic.symbol;
                if (currentSymbol && currentSymbol.type === "simple-marker") {
                    const newSymbol = currentSymbol.clone();
                    // Crear nuevo color con opacidad variable
                    newSymbol.color = new Color([255, 152, 0, newOpacity]);
                    graphic.symbol = newSymbol;
                }
            });
        });
    }, blinkSpeed);
}

// Función para configurar los botones del popup
function setupPopupButtons() {
    console.log('🔧 setupPopupButtons llamado');
    // Buscar botones dentro del popup de ArcGIS - intentar múltiples selectores
    let popupContainer = document.querySelector('.esri-popup__content');
    
    // Si no se encuentra, intentar otros selectores comunes
    if (!popupContainer) {
        popupContainer = document.querySelector('.esri-popup__main-container');
    }
    if (!popupContainer) {
        popupContainer = document.querySelector('.esri-popup');
    }
    if (!popupContainer) {
        // Buscar cualquier elemento con clase esri-popup
        const popups = document.querySelectorAll('[class*="esri-popup"]');
        if (popups.length > 0) {
            popupContainer = popups[0];
            console.log('🔍 Encontrado contenedor alternativo:', popupContainer.className);
        }
    }
    
    if (!popupContainer) {
        console.log('⚠️ Popup container no encontrado aún, reintentando...');
        console.log('🔍 Selectores probados: .esri-popup__content, .esri-popup__main-container, .esri-popup');
        return;
    }
    console.log('✅ Popup container encontrado:', popupContainer.className);
    
    // Buscar elementos con la clase popup-btn-enviar (pueden ser divs o buttons)
    let botones = popupContainer.querySelectorAll('.popup-btn-enviar');
    console.log(`🔍 Encontrados ${botones.length} elementos .popup-btn-enviar en el popup`);
    
    // Si no se encontraron botones, intentar crear uno dinámicamente
    if (botones.length === 0) {
        console.log('⚠️ No se encontraron botones, intentando crear dinámicamente...');
        
        // Buscar el contenedor de la alerta dentro del popup
        const alertaContainer = popupContainer.querySelector('.popup-alerta-container');
        if (alertaContainer) {
            // Intentar obtener datos del popup actual de múltiples formas
            let attrs = {};
            const popupFeature = mapView?.popup?.selectedFeature;
            
            if (popupFeature) {
                if (popupFeature.attributes) {
                    attrs = popupFeature.attributes;
                } else if (popupFeature.graphic && popupFeature.graphic.attributes) {
                    attrs = popupFeature.graphic.attributes;
                }
            }
            
            // Si aún no tenemos atributos, buscar en el contenido HTML del popup
            if (!attrs || Object.keys(attrs).length === 0) {
                console.log('⚠️ No se encontraron atributos en selectedFeature, buscando en HTML...');
                // Intentar extraer datos del HTML del popup
                const codigoElement = alertaContainer.querySelector('[data-codigo]');
                const nombreElement = alertaContainer.querySelector('[data-nombre]');
                if (codigoElement) {
                    attrs.codigo = codigoElement.getAttribute('data-codigo') || codigoElement.textContent.trim();
                }
                if (nombreElement) {
                    attrs.nombre = nombreElement.getAttribute('data-nombre') || nombreElement.textContent.trim();
                }
            }
            
            if (attrs && Object.keys(attrs).length > 0) {
                let codigo = attrs.codigo || 'N/A';
                const nombre = attrs.nombre || 'Puesto de Control';
                const anomalias = parseInt(attrs.anomalias) || 0;
                
                // Asegurar que codigo sea válido (no null, undefined, o string 'null')
                if (!codigo || codigo === 'null' || codigo === 'undefined' || codigo === 'N/A') {
                    codigo = `Puesto_${Date.now()}`;
                    console.log('⚠️ Código inválido, usando código temporal:', codigo);
                }
                
                // Parsear coordenadas
                let coordenadas = [];
                try {
                    if (attrs.coordenadas) {
                        if (typeof attrs.coordenadas === 'string') {
                            coordenadas = JSON.parse(attrs.coordenadas);
                        } else if (Array.isArray(attrs.coordenadas)) {
                            coordenadas = attrs.coordenadas;
                        }
                    }
                } catch (e) {
                    console.warn('Error al parsear coordenadas:', e);
                }
                
                // Buscar el divider o crear el botón antes del status
                const divider = alertaContainer.querySelector('.popup-divider');
                const statusDiv = alertaContainer.querySelector(`#correoStatus_${codigo}`);
                
                // Crear el botón dinámicamente
                const btnDiv = document.createElement('div');
                const btnId = `btnEnviarCorreo_${codigo}`;
                btnDiv.id = btnId;
                btnDiv.className = 'popup-btn-enviar';
                btnDiv.setAttribute('data-nombre', nombre);
                btnDiv.setAttribute('data-codigo', codigo);
                btnDiv.setAttribute('data-anomalias', anomalias.toString());
                btnDiv.setAttribute('data-coordenadas', JSON.stringify(coordenadas));
                console.log('✅ Botón creado dinámicamente con ID:', btnId, 'y código:', codigo);
                btnDiv.setAttribute('role', 'button');
                btnDiv.setAttribute('tabindex', '0');
                btnDiv.setAttribute('title', 'Enviar notificación de anomalías por correo electrónico');
                btnDiv.innerHTML = `
                    <span style="font-size: 22px !important; color: white !important; display: inline-block !important;">📧</span>
                    <span style="color: white !important; display: inline-block !important;">Enviar Notificación por Correo</span>
                `;
                
                // Insertar el botón después del divider o antes del status
                if (statusDiv) {
                    statusDiv.parentNode.insertBefore(btnDiv, statusDiv);
                } else if (divider) {
                    divider.parentNode.insertBefore(btnDiv, divider.nextSibling);
                } else {
                    alertaContainer.appendChild(btnDiv);
                }
                
                botones = [btnDiv];
                console.log('✅ Botón creado dinámicamente');
            }
        }
    }
    
    botones.forEach((btn, index) => {
        // Verificar si ya tiene un listener (evitar duplicados)
        if (btn.hasAttribute('data-listener-attached')) {
            console.log(`⏭️ Botón ${index + 1} ya tiene listener, omitiendo...`);
            return;
        }
        
        // Asegurar que sea un elemento clickeable
        if (!btn.hasAttribute('role')) {
            btn.setAttribute('role', 'button');
        }
        if (!btn.hasAttribute('tabindex')) {
            btn.setAttribute('tabindex', '0');
        }
        
        // Aplicar estilos inline directamente para asegurar que se vean
        btn.style.cssText = `
            width: 100% !important;
            padding: 16px 24px !important;
            background: linear-gradient(135deg, #28a745 0%, #20c997 50%, #28a745 100%) !important;
            background-size: 200% 100% !important;
            color: white !important;
            border: 3px solid #1e7e34 !important;
            border-radius: 12px !important;
            font-size: 16px !important;
            font-weight: 700 !important;
            cursor: pointer !important;
            transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1) !important;
            box-shadow: 0 6px 20px rgba(40, 167, 69, 0.4), 0 0 0 0 rgba(40, 167, 69, 0.2), inset 0 2px 4px rgba(255, 255, 255, 0.2) !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 10px !important;
            text-transform: uppercase !important;
            letter-spacing: 0.5px !important;
            position: relative !important;
            overflow: hidden !important;
            margin-top: 15px !important;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
            box-sizing: border-box !important;
            user-select: none !important;
        `;
        
        // Función para manejar el click
        const handleClick = function(e) {
            console.log('🔵 handleClick llamado', e);
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            
            if (this.hasAttribute('data-disabled') && this.getAttribute('data-disabled') === 'true') {
                console.log('⚠️ Botón deshabilitado, ignorando click');
                return;
            }
            
            console.log('📧 Botón de correo clickeado - ID:', this.id);
            console.log('📧 Atributos del botón:', {
                nombre: this.getAttribute('data-nombre'),
                codigo: this.getAttribute('data-codigo'),
                anomalias: this.getAttribute('data-anomalias'),
                coordenadas: this.getAttribute('data-coordenadas')
            });
            
            const nombre = this.getAttribute('data-nombre');
            const codigo = this.getAttribute('data-codigo');
            const anomalias = parseInt(this.getAttribute('data-anomalias'));
            const coordenadasStr = this.getAttribute('data-coordenadas');
            let coordenadas = [];
            try {
                coordenadas = JSON.parse(coordenadasStr);
            } catch (e) {
                console.warn('Error al parsear coordenadas:', e);
                // Intentar parsear como array directamente
                if (coordenadasStr && coordenadasStr.startsWith('[')) {
                    try {
                        coordenadas = eval('(' + coordenadasStr + ')');
                    } catch (e2) {
                        console.error('Error al evaluar coordenadas:', e2);
                    }
                }
            }
            
            console.log('✅ Datos para enviar correo:', { nombre, codigo, anomalias, coordenadas });
            try {
                enviarCorreoAlerta(nombre, codigo, anomalias, coordenadas, codigo);
            } catch (error) {
                console.error('❌ Error al llamar enviarCorreoAlerta:', error);
            }
        };
        
        // Agregar efecto hover
        btn.addEventListener('mouseenter', function() {
            if (!this.hasAttribute('data-disabled') || this.getAttribute('data-disabled') !== 'true') {
                this.style.transform = 'translateY(-3px) scale(1.02)';
                this.style.boxShadow = '0 8px 25px rgba(40, 167, 69, 0.5), 0 0 0 0 rgba(40, 167, 69, 0.3), inset 0 2px 4px rgba(255, 255, 255, 0.3)';
                this.style.borderColor = '#155724';
                this.style.backgroundPosition = '100% 0';
            }
        });
        
        btn.addEventListener('mouseleave', function() {
            if (!this.hasAttribute('data-disabled') || this.getAttribute('data-disabled') !== 'true') {
                this.style.transform = '';
                this.style.boxShadow = '0 6px 20px rgba(40, 167, 69, 0.4), 0 0 0 0 rgba(40, 167, 69, 0.2), inset 0 2px 4px rgba(255, 255, 255, 0.2)';
                this.style.borderColor = '#1e7e34';
                this.style.backgroundPosition = '';
            }
        });
        
        // Agregar soporte para teclado (accesibilidad)
        btn.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                handleClick.call(this, e);
            }
        });
        
        // Agregar listener de click con capture para asegurar que se capture
        btn.addEventListener('click', handleClick, true); // true = usar capture phase
        btn.addEventListener('click', handleClick, false); // también en bubble phase
        
        // Agregar listener de mousedown como respaldo
        btn.addEventListener('mousedown', function(e) {
            console.log('🖱️ MouseDown en botón:', this.id);
        });
        
        // Verificar que el listener se agregó
        console.log(`🔍 Listeners agregados al botón ${index + 1} (ID: ${btn.id})`);
        
        // Marcar como procesado
        btn.setAttribute('data-listener-attached', 'true');
        
        console.log(`✅ Botón ${index + 1} configurado correctamente con estilos inline`);
    });
    
    if (botones.length === 0) {
        console.warn('⚠️ No se encontraron botones .popup-btn-enviar en el popup después de todos los intentos');
        // Intentar buscar de forma más amplia para debugging
        const todosLosBotones = popupContainer.querySelectorAll('button, [role="button"]');
        console.log(`Total de elementos clickeables encontrados en el popup: ${todosLosBotones.length}`);
    } else {
        console.log(`✅ Total de ${botones.length} botón(es) configurado(s) exitosamente`);
    }
}

// Configurar botones de ver detalle
function setupDetalleButtons() {
    console.log('🔧 setupDetalleButtons llamado');
    const popupContainer = document.querySelector('.esri-popup__content') || 
                           document.querySelector('.esri-popup__main-container') ||
                           document.querySelector('.esri-popup');
    
    if (!popupContainer) {
        console.warn('⚠️ No se encontró el contenedor del popup');
        return;
    }
    
    const botonesDetalle = popupContainer.querySelectorAll('.popup-btn-detalle');
    console.log(`🔍 Encontrados ${botonesDetalle.length} botones de detalle`);
    
    botonesDetalle.forEach((btn, index) => {
        // Verificar si ya tiene listener
        if (btn.hasAttribute('data-listener-attached')) {
            console.log(`⏭️ Botón de detalle ${index + 1} ya tiene listener, omitiendo...`);
            return;
        }
        
        btn.setAttribute('data-listener-attached', 'true');
        
        // Agregar evento click
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            
            let codigo = btn.getAttribute('data-codigo');
            let nombre = btn.getAttribute('data-nombre');
            let sIdDependencia = btn.getAttribute('data-siddependencia');
            
            // Si los atributos están vacíos, intentar obtenerlos del gráfico seleccionado
            if (!sIdDependencia || !nombre || !codigo) {
                console.log('⚠️ Atributos faltantes en botón, obteniendo del popup...');
                if (mapView && mapView.popup && mapView.popup.selectedFeature) {
                    const selectedGraphic = mapView.popup.selectedFeature;
                    if (selectedGraphic && selectedGraphic.attributes) {
                        const attrs = selectedGraphic.attributes;
                        codigo = codigo || attrs.codigo || attrs.sIdDependencia || 'N/A';
                        nombre = nombre || attrs.nombre || 'Sin nombre';
                        sIdDependencia = sIdDependencia || attrs.sIdDependencia || attrs.codigo || 'N/A';
                        console.log('✅ Datos obtenidos del selectedFeature:', { codigo, nombre, sIdDependencia });
                    }
                }
            }
            
            console.log('📊 Abriendo panel de detalle para:', { codigo, nombre, sIdDependencia });
            
            if (!sIdDependencia || sIdDependencia === 'N/A' || sIdDependencia === 'null') {
                console.error('❌ No se puede abrir el panel: sIdDependencia no válido');
                alert('Error: No se pudo obtener la información de la dependencia. Por favor, intente hacer clic en el punto nuevamente.');
                return;
            }
            
            openAlertDetailPanel(sIdDependencia, nombre);
        });
        
        console.log(`✅ Botón de detalle ${index + 1} configurado`);
    });
}

// Abrir panel de detalle de alertas
function openAlertDetailPanel(sIdDependencia, nombre) {
    const panel = document.getElementById('alertDetailPanel');
    const mapContainer = document.getElementById('mapContainer');
    const puntoControl = document.getElementById('alertDetailPunto');
    
    if (!panel || !mapContainer) {
        console.error('❌ No se encontraron elementos del panel');
        return;
    }
    
    // Mostrar panel y ajustar mapa
    panel.style.display = 'flex';
    mapContainer.classList.add('panel-active');
    
    // Actualizar título
    if (puntoControl) {
        puntoControl.textContent = nombre || 'N/A';
    }
    
    // Mostrar loading
    const serieDailyTableBody = document.getElementById('alertSerieDailyTableBody');
    if (serieDailyTableBody) {
        serieDailyTableBody.innerHTML = '<tr><td colspan="13" style="text-align: center; padding: 20px;">Cargando datos...</td></tr>';
    }
    
    // Configurar botón de enviar correo en el panel
    const btnEnviarCorreo = document.getElementById('panelBtnEnviarCorreo');
    if (btnEnviarCorreo) {
        // Guardar datos en el botón
        btnEnviarCorreo.setAttribute('data-siddependencia', sIdDependencia);
        btnEnviarCorreo.setAttribute('data-nombre', nombre);
        
        // Remover listeners anteriores y agregar uno nuevo
        const nuevoBtn = btnEnviarCorreo.cloneNode(true);
        btnEnviarCorreo.parentNode.replaceChild(nuevoBtn, btnEnviarCorreo);
        
        nuevoBtn.addEventListener('click', function() {
            // Obtener el nombre actualizado del panel antes de enviar
            const puntoControlElement = document.getElementById('alertDetailPunto');
            const nombreActualizado = puntoControlElement ? puntoControlElement.textContent.trim() : nombre;
            console.log('📧 Click en botón de envío. Nombre del puesto:', nombreActualizado);
            enviarCorreoDesdePanel(sIdDependencia, nombreActualizado);
        });
    }
    
    // Cargar datos de alertas
    loadAlertDetailData(sIdDependencia);
    
    // Configurar botón de cerrar
    const closeBtn = document.getElementById('closeAlertPanel');
    if (closeBtn) {
        closeBtn.onclick = closeAlertDetailPanel;
    }
    
    // Configurar botón de minimizar
    const minimizeBtn = document.getElementById('minimizeAlertPanel');
    if (minimizeBtn) {
        minimizeBtn.onclick = closeAlertDetailPanel;
    }
    
    // Funcionalidad de redimensionamiento del panel
    const resizeHandle = document.getElementById('panelResizeHandle');
    const alertDetailPanel = document.getElementById('alertDetailPanel');
    // Reutilizar mapContainer ya declarado arriba, o usar querySelector si getElementById no funcionó
    const mapContainerResize = mapContainer || document.querySelector('.map-container');
    
    if (resizeHandle && alertDetailPanel) {
        let isResizing = false;
        let startX = 0;
        let startWidth = 0;
        
        // Cargar ancho guardado del localStorage
        const savedWidth = localStorage.getItem('alertPanelWidth');
            if (savedWidth) {
                const widthPercent = parseFloat(savedWidth);
                if (widthPercent >= 30 && widthPercent <= 90) {
                    alertDetailPanel.style.width = savedWidth;
                    if (mapContainerResize) {
                        mapContainerResize.style.width = (100 - widthPercent) + '%';
                    }
                }
            }
        
        resizeHandle.addEventListener('mousedown', (e) => {
            isResizing = true;
            startX = e.clientX;
            startWidth = alertDetailPanel.offsetWidth;
            
            document.body.style.cursor = 'ew-resize';
            document.body.style.userSelect = 'none';
            
            e.preventDefault();
        });
        
        document.addEventListener('mousemove', (e) => {
            if (!isResizing) return;
            
            const diffX = startX - e.clientX; // Negativo porque arrastramos hacia la izquierda
            const newWidth = startWidth + diffX;
            const windowWidth = window.innerWidth;
            const minWidth = 400; // Ancho mínimo en píxeles
            const maxWidth = windowWidth * 0.9; // 90% del ancho de la ventana
            
            // Calcular el ancho en porcentaje
            let widthPercent = (newWidth / windowWidth) * 100;
            
            // Limitar entre mínimo y máximo
            if (newWidth < minWidth) {
                widthPercent = (minWidth / windowWidth) * 100;
            } else if (newWidth > maxWidth) {
                widthPercent = (maxWidth / windowWidth) * 100;
            }
            
            // Aplicar el nuevo ancho
            alertDetailPanel.style.width = widthPercent + '%';
            
            // Ajustar el ancho del mapa
            if (mapContainerResize) {
                mapContainerResize.style.width = (100 - widthPercent) + '%';
            }
            
            e.preventDefault();
        });
        
        document.addEventListener('mouseup', () => {
            if (isResizing) {
                isResizing = false;
                document.body.style.cursor = '';
                document.body.style.userSelect = '';
                
                // Guardar el ancho en localStorage
                const currentWidth = alertDetailPanel.offsetWidth;
                const widthPercent = (currentWidth / window.innerWidth) * 100;
                localStorage.setItem('alertPanelWidth', widthPercent + '%');
            }
        });
        
        // Prevenir que el arrastre active otros eventos
        resizeHandle.addEventListener('dragstart', (e) => {
            e.preventDefault();
        });
    }
}

// Función NUEVA y LIMPIA para obtener datos directamente de la tabla renderizada
function obtenerSeriesDesdeTabla(sIdDependencia = '') {
    const tableBody = document.getElementById('alertSerieDailyTableBody');
    if (!tableBody) {
        console.warn('⚠️ No se encontró la tabla de series');
        return [];
    }
    
    const rows = tableBody.querySelectorAll('tr[data-serie-index]');
    if (rows.length === 0) {
        console.warn('⚠️ No se encontraron filas en la tabla');
        return [];
    }
    
    const series = [];
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    ayer.setHours(0, 0, 0, 0);
    const fechaControl = ayer.toISOString().split('T')[0]; // YYYY-MM-DD
    
    rows.forEach((row, idx) => {
        const cells = row.querySelectorAll('td');
        if (cells.length < 14) {
            console.warn(`⚠️ Fila ${idx + 1} no tiene suficientes celdas (${cells.length}, esperado 14)`);
            return;
        }
        
        // Extraer datos directamente de las celdas de la tabla o de atributos data-
        // Preferir atributos data- que contienen los códigos originales
        const tipoFlujo = row.getAttribute('data-tipo-flujo') || (cells[0].textContent.trim() === 'Entradas' ? 'E' : 'S');
        const nacionalidad = row.getAttribute('data-nacionalidad') || cells[2].textContent.trim();
        const etareo = row.getAttribute('data-etareo') || cells[3].textContent.trim();
        const sexo = row.getAttribute('data-sexo') || cells[4].textContent.trim();
        const dep = row.getAttribute('data-dep') || sIdDependencia || '';
        
        // Extraer valores de días (columnas 5-11)
        // Las celdas ahora contienen círculos (spans) en lugar de números
        const valoresDias = [];
        for (let i = 5; i <= 11; i++) {
            const cell = cells[i];
            // Buscar el span dentro de la celda
            const span = cell.querySelector('span');
            let valor = 0;
            if (span) {
                // Verificar el color de fondo del span para determinar el valor
                const bgColor = span.style.backgroundColor || window.getComputedStyle(span).backgroundColor;
                // Círculo rojo (#EF4444 o rgb(239, 68, 68)) = valor 1
                // Círculo blanco = valor 0
                if (bgColor.includes('239') || bgColor.includes('68') || bgColor.includes('#EF4444') || bgColor.toLowerCase().includes('ef4444')) {
                    valor = 1;
                } else {
                    valor = 0;
                }
            } else {
                // Fallback: intentar parsear el texto si no hay span
                const valorTexto = cell.textContent.trim();
                valor = parseInt(valorTexto) || 0;
            }
            valoresDias.push(valor);
        }
        
        // Extraer riesgo (columna 14, índice 13)
        // Columnas: 0=Tipo, 1=Periodo, 2=Nacionalidad, 3=Etareo, 4=Sexo, 5-11=D7-D1, 12=Registros, 13=RIESGO
        const riesgoTexto = cells.length > 13 ? cells[13].textContent.trim() : '';
        let riesgo = 'Bajo';
        if (riesgoTexto.includes('Alto')) {
            riesgo = 'Alto';
        } else if (riesgoTexto.includes('Medio')) {
            riesgo = 'Medio';
        }
        
        // Solo incluir series con riesgo Medio o Alto
        console.log(`🔍 Fila ${idx + 1}: riesgo="${riesgo}", valoresDias=[${valoresDias.join(',')}]`);
        if (riesgo === 'Medio' || riesgo === 'Alto') {
            // Convertir etareo de nombre completo a código si es necesario
            let etareoCodigo = etareo;
            if (etareo === 'Adulto') etareoCodigo = 'AD';
            else if (etareo === 'Menor Edad') etareoCodigo = 'ME';
            else if (etareo === 'Adulto Mayor') etareoCodigo = 'AM';
            
            series.push({
                tipoFlujo: tipoFlujo,
                nacionalidad: nacionalidad,
                etareo: etareoCodigo,
                sexo: sexo,
                dep: dep,
                valoresDias: valoresDias,
                riesgo: riesgo,
                fechaControl: fechaControl
            });
            
            console.log(`✅ Serie ${series.length} extraída de tabla:`, {
                tipoFlujo: tipoFlujo,
                nacionalidad: nacionalidad,
                etareo: etareo,
                sexo: sexo,
                valoresDias: valoresDias,
                riesgo: riesgo
            });
        }
    });
    
    console.log(`📊 Total de series extraídas de la tabla: ${series.length}`);
    return series;
}

// Función para enviar correo desde el panel - VERSIÓN LIMPIA
function enviarCorreoDesdePanel(sIdDependencia, nombre) {
    console.log('📨 ===== INICIANDO ENVÍO DE CORREO =====');
    console.log('📨 Datos iniciales:', { sIdDependencia, nombre });
    
    const statusDiv = document.getElementById('panelCorreoStatus');
    if (statusDiv) {
        statusDiv.style.display = 'block';
        statusDiv.innerHTML = '<span style="color: #ffc107;">⏳ Enviando correo...</span>';
    }
    
    // 1. Obtener el nombre del puesto desde el panel actual (más confiable)
    const puntoControlElement = document.getElementById('alertDetailPunto');
    const nombrePuesto = puntoControlElement ? puntoControlElement.textContent.trim() : nombre;
    console.log('📋 Nombre del puesto obtenido del panel:', nombrePuesto);
    
    // 2. Obtener coordenadas de la dependencia
    let coordenadas = null;
    if (window.dependenciasData) {
        const dep = window.dependenciasData.find(d => (d.sIdDependencia || d.codigo) === sIdDependencia);
        if (dep && dep.coordenadas) {
            coordenadas = dep.coordenadas;
        }
    }
    
    // 3. OBTENER SERIES DIRECTAMENTE DE LA TABLA RENDERIZADA (FUENTE DE VERDAD)
    const seriesRiesgo = obtenerSeriesDesdeTabla(sIdDependencia);
    
    if (seriesRiesgo.length === 0) {
        console.error('❌ No se encontraron series con riesgo Medio/Alto en la tabla');
        if (statusDiv) {
            statusDiv.innerHTML = '<span style="color: #dc3545;">❌ No hay series para enviar</span>';
        }
        return;
    }
    
    // 4. Calcular número de anomalías (suma de frecuencia)
    const anomalias = seriesRiesgo.reduce((sum, s) => {
        const frecuencia = s.valoresDias.reduce((freq, v) => freq + v, 0);
        return sum + frecuencia;
    }, 0);
    
    console.log('📤 ===== DATOS FINALES PARA ENVÍO =====');
    console.log('📤 puesto_nombre:', nombrePuesto);
    console.log('📤 puesto_codigo:', sIdDependencia);
    console.log('📤 anomalias:', anomalias);
    console.log('📤 series_riesgo:', seriesRiesgo.length, 'series');
    seriesRiesgo.forEach((serie, idx) => {
        console.log(`  Serie ${idx + 1}:`, {
            tipoFlujo: serie.tipoFlujo,
            nacionalidad: serie.nacionalidad,
            etareo: serie.etareo,
            sexo: serie.sexo,
            valoresDias: serie.valoresDias,
            riesgo: serie.riesgo
        });
    });
    
    // 5. Enviar correo con los datos exactos de la tabla
    enviarCorreoAlertaConSeries(nombrePuesto, sIdDependencia, anomalias, coordenadas, sIdDependencia, seriesRiesgo);
    
    // Actualizar el estado después de un momento
    setTimeout(() => {
        if (statusDiv) {
            statusDiv.innerHTML = '<span style="color: #28a745;">✅ Correo enviado correctamente</span>';
            setTimeout(() => {
                statusDiv.style.display = 'none';
            }, 3000);
        }
    }, 2000);
}

// Cerrar panel de detalle
function closeAlertDetailPanel() {
    const panel = document.getElementById('alertDetailPanel');
    const mapContainer = document.getElementById('mapContainer');
    const mapContainerQuery = mapContainer || document.querySelector('.map-container');
    
    if (panel) {
        panel.style.display = 'none';
        // Restablecer el ancho del panel a su valor por defecto
        panel.style.width = '50%';
    }
    
    if (mapContainerQuery) {
        mapContainerQuery.classList.remove('panel-active');
        // Restaurar el mapa a tamaño completo (100%)
        mapContainerQuery.style.width = '100%';
    }
    
    // Limpiar el ancho guardado en localStorage para que vuelva al valor por defecto
    localStorage.removeItem('alertPanelWidth');
}

// Cargar datos de detalle de alertas
function loadAlertDetailData(sIdDependencia) {
    if (!sIdDependencia) {
        console.error('❌ No se proporcionó sIdDependencia');
        return;
    }
    
    // Obtener fechas (últimos 7 días desde ayer)
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1); // Ayer
    ayer.setHours(0, 0, 0, 0);
    const fechaHasta = new Date(ayer); // Fecha máxima: ayer
    const fechaDesde = new Date(ayer);
    fechaDesde.setDate(fechaDesde.getDate() - 6); // 7 días hacia atrás desde ayer
    
    const fechaDesdeStr = fechaDesde.toISOString().split('T')[0];
    const fechaHastaStr = fechaHasta.toISOString().split('T')[0];
    
    console.log(`📡 Cargando datos de alertas para dependencia ${sIdDependencia} desde ${fechaDesdeStr} hasta ${fechaHastaStr}`);
    
    // Llamar a la API para obtener detalles
    fetch(`/api/datos-mapa/?dependencia=${sIdDependencia}&fecha_desde=${fechaDesdeStr}&fecha_hasta=${fechaHastaStr}`)
        .then(response => response.json())
        .then(data => {
            console.log('✅ Datos de alertas recibidos:', data);
            
            // Buscar la dependencia en los datos
            const dependencia = data.dependencias?.find(dep => 
                dep.sIdDependencia === sIdDependencia || 
                dep.codigo === sIdDependencia
            );
            
            if (!dependencia || !dependencia.alertas || !dependencia.alertas.detalle) {
                console.warn('⚠️ No se encontraron detalles de alertas');
                const tableBody = document.getElementById('alertSerieDailyTableBody');
                if (tableBody) {
                    tableBody.innerHTML = '<tr><td colspan="13" style="text-align: center; padding: 20px;">No se encontraron alertas para esta dependencia</td></tr>';
                }
                return;
            }
            
            // Guardar datos globalmente para filtrado
            alertDetailData = dependencia.alertas.detalle;
            
            // Renderizar tabla principal de últimos 7 días con todas las series
            renderSerieDailyTableMain(alertDetailData);
            
            // Actualizar select de nacionalidades
            updateNacionalidadesSelect(alertDetailData);
        })
        .catch(error => {
            console.error('❌ Error al cargar datos de alertas:', error);
            const tableBody = document.getElementById('alertSerieDailyTableBody');
            if (tableBody) {
                tableBody.innerHTML = '<tr><td colspan="13" style="text-align: center; padding: 20px; color: #f44336;">Error al cargar los datos</td></tr>';
            }
        });
}

// Renderizar tabla principal de últimos 7 días con todas las series
async function renderSerieDailyTableMain(detalle, nacionalidadFiltro = '') {
    const tableContainer = document.getElementById('alertSerieDailyTableContainer');
    const tableBody = document.getElementById('alertSerieDailyTableBody');
    if (!tableContainer || !tableBody) {
        console.warn('⚠️ No se encontraron elementos de la tabla diaria');
        return;
    }
    
    // Filtrar por nacionalidad si se especifica
    let datosFiltrados = detalle;
    if (nacionalidadFiltro) {
        datosFiltrados = detalle.filter(a => a.sIdPaisNacionalidad === nacionalidadFiltro);
    }
    
    if (datosFiltrados.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="14" style="text-align: center; padding: 20px;">No hay registros para los filtros seleccionados</td></tr>';
        tableContainer.style.display = 'block';
        return;
    }
    
    // Agrupar por serie
    const seriesAgrupadas = {};
    datosFiltrados.forEach(alerta => {
        const serie = alerta.serie || `${alerta.sTipo}${alerta.sIdDependencia}${alerta.sIdPaisNacionalidad}${alerta.etareo}${alerta.sSexo}`;
        if (!seriesAgrupadas[serie]) {
            seriesAgrupadas[serie] = {
                dep: alerta.sIdDependencia || 'N/A',
                tipoFlujo: alerta.sTipo === 'E' ? 'E' : 'S',
                nacionalidad: alerta.sIdPaisNacionalidad || 'N/A', // Guardar código, no nombre completo
                nacionalidadNombre: getNombrePaisCompleto(alerta.sIdPaisNacionalidad) || 'N/A', // Nombre completo para mostrar
                etareo: alerta.etareo || 'N/A',
                sexo: alerta.sSexo || 'N/A',
                registros: 0,
                anomalias: 0,
                fechas: new Set()
            };
        }
        seriesAgrupadas[serie].registros += (alerta.registros || 0);
        seriesAgrupadas[serie].anomalias += (alerta.outliers_arima || 0);
        if (alerta.dFechaControl) {
            seriesAgrupadas[serie].fechas.add(alerta.dFechaControl);
        }
    });
    
    // Convertir a array y ordenar por anomalías descendente
    const seriesArray = Object.values(seriesAgrupadas).sort((a, b) => b.anomalias - a.anomalias);
    
    // Guardar datos de series para el gráfico
    window.alertDetailSeriesData = seriesArray;
    
    // Obtener los últimos 7 días desde AYER hacia atrás (no desde la fecha máxima de los datos)
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1); // Ayer
    ayer.setHours(0, 0, 0, 0); // Normalizar a medianoche
    
    // Obtener los últimos 7 días desde ayer hacia atrás (D7 a D1, de más antiguo a más reciente)
    const ultimos7Dias = [];
    for (let i = 6; i >= 0; i--) {
        const fecha = new Date(ayer);
        fecha.setDate(fecha.getDate() - i);
        ultimos7Dias.push(fecha);
    }
    
    // Obtener la fecha máxima de los datos solo para mostrar en dFechaControl
    const todasLasFechas = [];
    datosFiltrados.forEach(d => {
        if (d.dFechaControl) {
            todasLasFechas.push(new Date(d.dFechaControl));
        }
    });
    
    const fechaMaxima = todasLasFechas.length > 0 ? new Date(Math.max(...todasLasFechas)) : ayer;
    
    // Formatear fechas para comparación y visualización
    const formatearFecha = (fecha) => {
        if (!fecha) return null;
        const d = new Date(fecha);
        return d.toISOString().split('T')[0]; // YYYY-MM-DD
    };
    
    const formatearFechaCorta = (fecha) => {
        if (!fecha) return '';
        const d = new Date(fecha);
        const dia = d.getDate();
        const mes = d.toLocaleDateString('es-PE', { month: 'short' });
        return `${dia}-${mes}`;
    };
    
    // Actualizar encabezados de columnas con las fechas
    ultimos7Dias.forEach((fecha, index) => {
        const colHeader = document.getElementById(`dayCol${index + 1}`);
        if (colHeader) {
            colHeader.textContent = formatearFechaCorta(fecha);
        }
    });
    
    // Calcular riesgo para cada serie
    const seriesConRiesgo = seriesArray.map((serie, index) => {
        // Calcular valores para esta serie específica
        // serie.nacionalidad ahora es el código (corregido arriba)
        const datosSerie = datosFiltrados.filter(a => {
            return a.sIdDependencia === serie.dep &&
                   a.sTipo === (serie.tipoFlujo === 'E' ? 'E' : 'S') &&
                   a.sIdPaisNacionalidad === serie.nacionalidad &&
                   a.etareo === serie.etareo &&
                   a.sSexo === serie.sexo;
        });
        
        const serieInfo = `${serie.tipoFlujo}-${serie.nacionalidad}-${serie.etareo}-${serie.sexo}`;
        
        // Crear mapa de datos por fecha para esta serie
        const datosPorFecha = {};
        datosSerie.forEach(dato => {
            const fechaStr = formatearFecha(dato.dFechaControl);
            if (fechaStr) {
                if (!datosPorFecha[fechaStr]) {
                    datosPorFecha[fechaStr] = [];
                }
                datosPorFecha[fechaStr].push(dato);
            }
        });
        
        // Calcular valores D7 a D1
        const valoresDias = ultimos7Dias.map(fecha => {
            const fechaStr = formatearFecha(fecha);
            const datosDia = datosPorFecha[fechaStr] || [];
            
            // Verificar si hay anomalía: desviaciones >= 3 o outliers_arima > 0
            const tieneAnomalia = datosDia.some(d => {
                const desviaciones = d.desviaciones || 0;
                const outliers_arima = d.outliers_arima || 0;
                return desviaciones >= 3 || outliers_arima > 0;
            });
            
            return tieneAnomalia ? 1 : 0;
        });
        
        // Calcular FRECUENCIA
        const frecuencia = valoresDias.reduce((sum, val) => sum + val, 0);
        
        // Calcular PERSISTENCIA
        const calcularPersistencia = (fila) => {
            let maxRacha = 0;
            let rachaActual = 0;
            for (let i = 0; i < fila.length; i++) {
                if (fila[i] === 1) {
                    rachaActual++;
                    maxRacha = Math.max(maxRacha, rachaActual);
                } else {
                    rachaActual = 0;
                }
            }
            return maxRacha;
        };
        
        const persistencia = calcularPersistencia(valoresDias);
        
        // Calcular PF según bins: [-1, 2, 4, 7] -> [1, 2, 3] (igual que backend)
        let pf = 1;
        if (frecuencia <= 2) {
            pf = 1;
        } else if (frecuencia <= 4) {
            pf = 2;
        } else {
            pf = 3;
        }
        
        // Calcular PP según bins: [-1, 1, 3, 7] -> [1, 2, 3] (igual que backend)
        let pp = 1;
        if (persistencia <= 1) {
            pp = 1;
        } else if (persistencia <= 3) {
            pp = 2;
        } else {
            pp = 3;
        }
        
        // Calcular PR
        const pr = pf * pp;
        
        // Calcular RIESGO según matriz de riesgo (igual que backend)
        // PR = 1,2: Bajo (Verde)
        // PR = 3,4: Medio (Amarillo)
        // PR = 6,9: Alto (Rojo)
        let riesgo = 'Bajo';
        let riesgoColor = '#22C55E';
        let nivelClass = 'alert-nivel-1';
        
        if (pr === 6 || pr === 9) {
            riesgo = 'Alto';
            riesgoColor = '#EF4444';
            nivelClass = 'alert-nivel-4';
        } else if (pr === 3 || pr === 4) {
            riesgo = 'Medio';
            riesgoColor = '#EAB308';
            nivelClass = 'alert-nivel-3';
        } else {
            // PR = 1 o 2
            riesgo = 'Bajo';
            riesgoColor = '#22C55E';
            nivelClass = 'alert-nivel-1';
        }
        
        return {
            serie: serie,
            valoresDias: valoresDias,
            frecuencia: frecuencia,
            persistencia: persistencia,
            pf: pf,
            pp: pp,
            pr: pr,
            riesgo: riesgo,
            riesgoColor: riesgoColor,
            nivelClass: nivelClass,
            index: index
        };
    }); // Mostrar todas las series (Alto, Medio y Bajo)
    
    // Encontrar el riesgo máximo
    const riesgosMaximos = seriesConRiesgo.filter(s => s.frecuencia > 0);
    if (riesgosMaximos.length > 0) {
        riesgosMaximos.sort((a, b) => {
            const nivelA = a.riesgo === 'Alto' ? 3 : a.riesgo === 'Medio' ? 2 : 1;
            const nivelB = b.riesgo === 'Alto' ? 3 : b.riesgo === 'Medio' ? 2 : 1;
            if (nivelA !== nivelB) return nivelB - nivelA;
            return b.pr - a.pr;
        });
    }
    
    // Si no hay series, mostrar mensaje
    if (seriesConRiesgo.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="14" style="text-align: center; padding: 20px;">No hay series disponibles</td></tr>';
        tableContainer.style.display = 'block';
        return;
    }
    
    // Ordenar series por riesgo (Alto, Medio, Bajo) y luego por PR descendente
    seriesConRiesgo.sort((a, b) => {
        const nivelA = a.riesgo === 'Alto' ? 3 : a.riesgo === 'Medio' ? 2 : 1;
        const nivelB = b.riesgo === 'Alto' ? 3 : b.riesgo === 'Medio' ? 2 : 1;
        if (nivelA !== nivelB) return nivelB - nivelA; // Ordenar por nivel de riesgo
        return b.pr - a.pr; // Si mismo nivel, ordenar por PR descendente
    });
    
    // Separar series por nivel de riesgo
    const seriesAlto = seriesConRiesgo.filter(s => s.riesgo === 'Alto');
    const seriesMedio = seriesConRiesgo.filter(s => s.riesgo === 'Medio');
    const seriesBajo = seriesConRiesgo.filter(s => s.riesgo === 'Bajo');
    
    // Limitar series de riesgo "Bajo" a máximo 5, pero mantener TODAS las de "Medio" y "Alto"
    const seriesBajoLimitadas = seriesBajo.slice(0, 5);
    
    // Combinar todas las series: TODAS las de Alto + TODAS las de Medio + Bajo (limitado a 5)
    // IMPORTANTE: Siempre mostrar todas las series de riesgo Medio y Alto, independientemente del nivel de la alerta seleccionada
    const seriesParaRenderizar = [...seriesAlto, ...seriesMedio, ...seriesBajoLimitadas];
    
    // Debug: Verificar qué series se están mostrando
    console.log('📊 Series para renderizar:', {
        total: seriesParaRenderizar.length,
        alto: seriesAlto.length,
        medio: seriesMedio.length,
        bajo: seriesBajoLimitadas.length,
        bajoTotal: seriesBajo.length
    });
    
    // Calcular fechas de los últimos 7 días (coincide con las columnas D7 a D1 de la tabla)
    // Usar métodos locales para evitar problemas de timezone
    // Reutilizar la variable 'ayer' ya declarada arriba
    
    const fechaHasta7Dias = new Date(ayer); // Fecha máxima: ayer
    const fechaDesde7Dias = new Date(ayer);
    fechaDesde7Dias.setDate(fechaDesde7Dias.getDate() - 6); // 7 días incluyendo ayer (ayer - 6 días = 7 días total)
    fechaDesde7Dias.setHours(0, 0, 0, 0);
    
    // Formatear fechas usando métodos locales para evitar problemas de timezone UTC
    const formatearFechaLocal = (fecha) => {
        const año = fecha.getFullYear();
        const mes = String(fecha.getMonth() + 1).padStart(2, '0');
        const dia = String(fecha.getDate()).padStart(2, '0');
        return `${año}-${mes}-${dia}`;
    };
    
    const fechaDesde7DiasStr = formatearFechaLocal(fechaDesde7Dias);
    const fechaHasta7DiasStr = formatearFechaLocal(fechaHasta7Dias);
    
    // Función para formatear fecha en formato dd/MMM (mes en texto) para mostrar en el período
    const formatearFechaPeriodo = (fecha) => {
        const dia = String(fecha.getDate()).padStart(2, '0');
        const mesTexto = fecha.toLocaleDateString('es-PE', { month: 'short' }); // Ene, Feb, Mar, etc.
        return `${dia}/${mesTexto}`;
    };
    
    const fechaDesde7DiasPeriodo = formatearFechaPeriodo(fechaDesde7Dias);
    const fechaHasta7DiasPeriodo = formatearFechaPeriodo(fechaHasta7Dias);
    
    // Función para obtener la sumatoria de registros de los últimos 7 días para una serie (coincide con D7-D1)
    const obtenerSumaRegistros7Dias = async (serie) => {
        try {
            // Usar código de nacionalidad para construir valorSerie
            const valorSerie = `${serie.tipoFlujo}${serie.dep}${serie.nacionalidad}${serie.etareo}${serie.sexo}`;
            const response = await fetch(`/api/registros-serie/?dependencia=${serie.dep}&serie=${valorSerie}&fecha_desde=${fechaDesde7DiasStr}&fecha_hasta=${fechaHasta7DiasStr}`);
            
            if (!response.ok) {
                console.warn(`⚠️ Error al obtener registros para serie ${valorSerie}:`, response.status);
                return 0;
            }
            
            const data = await response.json();
            if (data.error) {
                console.warn(`⚠️ Error en respuesta para serie ${valorSerie}:`, data.error);
                return 0;
            }
            
            const registros = data.registros || [];
            // Sumar todos los registros de los últimos 7 días (coincide con las columnas D7-D1)
            const suma = registros.reduce((total, registro) => {
                const valor = registro.registros || 0;
                return total + (typeof valor === 'number' ? valor : parseInt(valor) || 0);
            }, 0);
            
            return suma;
        } catch (error) {
            console.warn(`⚠️ Error al obtener suma de registros para serie:`, error);
            return 0;
        }
    };
    
    // Obtener sumas de registros para todas las series en paralelo
    const promesasSumas = seriesParaRenderizar.map(item => 
        obtenerSumaRegistros7Dias(item.serie).then(suma => ({ index: item.index, suma }))
    );
    
    // Esperar a que todas las consultas terminen
    const sumasRegistros = await Promise.all(promesasSumas);
    
    // Crear un mapa de índices a sumas para acceso rápido
    const mapaSumas = {};
    sumasRegistros.forEach(({ index, suma }) => {
        mapaSumas[index] = suma;
    });
    
    // Renderizar todas las series filtradas en la tabla
    tableBody.innerHTML = seriesParaRenderizar.map((item, idx) => {
        const serie = item.serie;
        const valoresDias = item.valoresDias;
        const riesgo = item.riesgo;
        const riesgoColor = item.riesgoColor;
        const nivelClass = item.nivelClass;
        const pr = item.pr;
        
        // dFechaControl siempre debe ser la fecha de ayer
        const fechaControl = formatearFecha(ayer);
        
        const tipoFlujoTexto = serie.tipoFlujo === 'E' ? 'Entradas' : 'Salidas';
        
        // Obtener la suma de registros de los últimos 7 días (coincide con las columnas D7-D1)
        const sumaRegistros7Dias = mapaSumas[item.index] || 0;
        
        // Formatear el rango de fechas del período (últimos 7 días) en formato dd/MMM
        const periodoTexto = `${fechaDesde7DiasPeriodo} - ${fechaHasta7DiasPeriodo}`;
        
        return `
            <tr class="${nivelClass}" data-serie-index="${item.index}" 
                data-tipo-flujo="${serie.tipoFlujo}" 
                data-nacionalidad="${serie.nacionalidad}" 
                data-etareo="${serie.etareo}" 
                data-sexo="${serie.sexo}"
                data-dep="${serie.dep}"
                style="cursor: pointer;">
                <td style="font-weight: 600;">${tipoFlujoTexto}</td>
                <td>${periodoTexto}</td>
                <td>${serie.nacionalidadNombre || getNombrePaisCompleto(serie.nacionalidad)}</td>
                <td>${getNombreEtareoCompleto(serie.etareo)}</td>
                <td>${serie.sexo}</td>
                ${valoresDias.map(valor => {
                    if (valor === 1) {
                        return `<td style="text-align: center;"><span style="display: inline-block; width: 16px; height: 16px; border-radius: 50%; background-color: #EF4444; border: 1px solid #EF4444;"></span></td>`;
                    } else {
                        return `<td style="text-align: center;"><span style="display: inline-block; width: 16px; height: 16px; border-radius: 50%; background-color: #ffffff; border: 1px solid #999;"></span></td>`;
                    }
                }).join('')}
                <td style="text-align: center; font-weight: 600; color: ${nivelClass.includes('alert-nivel-1') ? '#fff' : '#000'};">
                    ${sumaRegistros7Dias}
                </td>
                <td>
                    <span style="display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 10px; font-weight: 600; background: ${riesgoColor}; color: ${pr > 2 ? '#fff' : '#000'};">
                        ${riesgo}
                    </span>
                </td>
            </tr>
        `;
    }).join('');
    
    // Verificar si hay series con riesgo Medio o Alto para mostrar/ocultar botón
    const seriesMedioAlto = seriesConRiesgo.filter(s => s.riesgo === 'Medio' || s.riesgo === 'Alto');
    const btnEnviarCorreo = document.getElementById('panelBtnEnviarCorreo');
    if (btnEnviarCorreo) {
        if (seriesMedioAlto.length > 0) {
            btnEnviarCorreo.style.display = 'flex';
            // Guardar series con riesgo Medio/Alto en el botón para enviarlas al correo
            btnEnviarCorreo.setAttribute('data-series-riesgo', JSON.stringify(seriesMedioAlto.map(s => ({
                tipoFlujo: s.serie.tipoFlujo,
                nacionalidad: s.serie.nacionalidad,
                etareo: s.serie.etareo,
                sexo: s.serie.sexo,
                valoresDias: s.valoresDias,
                frecuencia: s.frecuencia,
                persistencia: s.persistencia,
                pf: s.pf,
                pp: s.pp,
                pr: s.pr,
                riesgo: s.riesgo
            }))));
        } else {
            btnEnviarCorreo.style.display = 'none';
        }
    }
    
    // Aplicar estilos de texto según nivel y agregar event listeners
    const rows = tableBody.querySelectorAll('tr[data-serie-index]');
    rows.forEach(row => {
        // Aplicar estilos de texto
        const nivelClass = row.className;
        const tds = row.querySelectorAll('td');
        tds.forEach(td => {
            if (nivelClass.includes('alert-nivel-1') || nivelClass.includes('alert-nivel-4')) {
                td.style.color = '#fff';
            } else {
                td.style.color = '#000';
            }
        });
        
        // Agregar event listener para mostrar gráfico
        row.addEventListener('click', function() {
            // Remover selección anterior
            rows.forEach(r => r.classList.remove('selected'));
            // Agregar selección a la fila actual
            this.classList.add('selected');
            
            const serieIndex = parseInt(this.getAttribute('data-serie-index'));
            // Buscar la serie original en seriesArray usando el índice guardado
            const serie = seriesArray[serieIndex];
            
            if (serie) {
                // Obtener datos de la serie temporal para el gráfico
                loadSerieTemporalChart(serie, datosFiltrados);
            }
        });
    });
    
    // Mostrar la tabla
    tableContainer.style.display = 'block';
}

// Actualizar select de nacionalidades
function updateNacionalidadesSelect(detalle) {
    const select = document.getElementById('alertDetailNacionalidad');
    if (!select) return;
    
    // Obtener nacionalidades únicas
    const nacionalidades = [...new Set(detalle.map(a => a.sIdPaisNacionalidad).filter(n => n))].sort();
    
    // Limpiar opciones excepto "Todas"
    select.innerHTML = '<option value="">Todas</option>';
    
    // Añadir opciones
    nacionalidades.forEach(nacionalidad => {
        const option = document.createElement('option');
        option.value = nacionalidad;
        option.textContent = nacionalidad;
        select.appendChild(option);
    });
    
    // Agregar listener para filtrar
    select.onchange = function() {
        renderSerieDailyTableMain(alertDetailData, this.value);
        // Ocultar gráfico y tabla al filtrar
        const chartSection = document.getElementById('alertDetailChartSection');
        if (chartSection) {
            chartSection.style.display = 'none';
        }
        const serieTableContainer = document.getElementById('alertSerieTableContainer');
        if (serieTableContainer) {
            serieTableContainer.style.display = 'none';
        }
    };
}

// Variable global para almacenar detalle completo (para filtrado)
let alertDetailData = [];

// Variable global para el gráfico
// Variables globales de gráficos movidas a graficos_series.js
// let alertDetailChart = null;
// let alertRegistrosChart = null;

// Renderizar tabla de últimos 7 días de la serie seleccionada
// Calcula según la lógica del notebook: persistencia, PF, PP, PR y riesgo
function renderSerieDailyTable(serie, detalleCompleto) {
    console.log('📊 Renderizando tabla diaria para serie:', serie);
    
    const tableContainer = document.getElementById('alertSerieDailyTableContainer');
    const tableBody = document.getElementById('alertSerieDailyTableBody');
    if (!tableContainer || !tableBody) {
        console.warn('⚠️ No se encontraron elementos de la tabla diaria');
        return;
    }
    
    // Filtrar datos de la serie específica
    const datosSerie = detalleCompleto.filter(a => {
        return a.sIdDependencia === serie.dep &&
               a.sTipo === (serie.tipoFlujo === 'E' ? 'E' : 'S') &&
               a.sIdPaisNacionalidad === serie.nacionalidad &&
               a.etareo === serie.etareo &&
               a.sSexo === serie.sexo;
    });
    
    if (datosSerie.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="13" style="text-align: center; padding: 20px; color: #999;">No hay datos para esta serie</td></tr>';
        tableContainer.style.display = 'block';
        return;
    }
    
    // Formatear fechas para comparación
    const formatearFecha = (fecha) => {
        if (!fecha) return null;
        const d = new Date(fecha);
        return d.toISOString().split('T')[0]; // YYYY-MM-DD
    };
    
    const formatearFechaCorta = (fecha) => {
        if (!fecha) return '';
        const d = new Date(fecha);
        const dia = d.getDate();
        const mes = d.toLocaleDateString('es-PE', { month: 'short' });
        return `${dia}-${mes}`;
    };
    
    // Obtener los últimos 7 días desde AYER hacia atrás (no desde la fecha máxima de los datos)
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1); // Ayer
    ayer.setHours(0, 0, 0, 0); // Normalizar a medianoche
    
    // Obtener los últimos 7 días desde ayer hacia atrás (D7 a D1, de más antiguo a más reciente)
    const ultimos7Dias = [];
    for (let i = 6; i >= 0; i--) {
        const fecha = new Date(ayer);
        fecha.setDate(fecha.getDate() - i);
        ultimos7Dias.push(fecha);
    }
    
    // Actualizar encabezados de columnas con las fechas (D7 a D1, de más antiguo a más reciente)
    ultimos7Dias.forEach((fecha, index) => {
        const colHeader = document.getElementById(`dayCol${index + 1}`);
        if (colHeader) {
            colHeader.textContent = formatearFechaCorta(fecha);
        }
    });
    
    // Crear mapa de datos por fecha
    const datosPorFecha = {};
    datosSerie.forEach(dato => {
        const fechaStr = formatearFecha(dato.dFechaControl);
        if (fechaStr) {
            if (!datosPorFecha[fechaStr]) {
                datosPorFecha[fechaStr] = [];
            }
            datosPorFecha[fechaStr].push(dato);
        }
    });
    
    // Calcular valores D7 a D1 (de más antiguo a más reciente)
    // Según el notebook: marcar desviaciones >= 3 como 1, sino 0
    // O si hay outliers_arima > 0, también es 1
    const valoresDias = ultimos7Dias.map(fecha => {
        const fechaStr = formatearFecha(fecha);
        const datosDia = datosPorFecha[fechaStr] || [];
        
        // Verificar si hay anomalía: desviaciones >= 3 o outliers_arima > 0
        const tieneAnomalia = datosDia.some(d => {
            const desviaciones = d.desviaciones || 0;
            const outliers_arima = d.outliers_arima || 0;
            return desviaciones >= 3 || outliers_arima > 0;
        });
        
        return tieneAnomalia ? 1 : 0;
    });
    
    // Calcular FRECUENCIA (suma de D1 a D7)
    const frecuencia = valoresDias.reduce((sum, val) => sum + val, 0);
    
    // Calcular PERSISTENCIA (máxima racha consecutiva de 1s)
    // Función similar a max_persistencia del notebook
    const calcularPersistencia = (fila) => {
        let maxRacha = 0;
        let rachaActual = 0;
        
        for (let i = 0; i < fila.length; i++) {
            if (fila[i] === 1) {
                rachaActual++;
                maxRacha = Math.max(maxRacha, rachaActual);
            } else {
                rachaActual = 0;
            }
        }
        
        return maxRacha;
    };
    
    const persistencia = calcularPersistencia(valoresDias);
    
    // Calcular PF según bins: [-1, 2, 4, 7] -> [1, 2, 3] (igual que backend)
    let pf = 1;
    if (frecuencia <= 2) {
        pf = 1;
    } else if (frecuencia <= 4) {
        pf = 2;
    } else {
        pf = 3;
    }
    
    // Calcular PP (Puntuación de Persistencia)
    // bins = [-1, 1, 3, 7] -> labels = [1, 2, 3]
    let pp = 1; // Bajo por defecto
    if (persistencia > 1 && persistencia <= 3) {
        pp = 2; // Medio
    } else if (persistencia > 3) {
        pp = 3; // Alto
    }
    
    // Calcular PR (Producto de PF × PP)
    const pr = pf * pp;
    
    // Calcular RIESGO según PR
    // PR <= 2: Bajo, PR <= 4: Medio, PR > 4: Alto
    let riesgo = 'Bajo';
    let riesgoColor = '#22C55E'; // Verde
    let nivelClass = 'alert-nivel-1';
    
    if (pr > 4) {
        riesgo = 'Alto';
        riesgoColor = '#EF4444'; // Rojo
        nivelClass = 'alert-nivel-4';
    } else if (pr > 2) {
        riesgo = 'Medio';
        riesgoColor = '#EAB308'; // Amarillo
        nivelClass = 'alert-nivel-3';
    }
    
    // dFechaControl siempre debe ser la fecha de ayer
    const fechaControl = formatearFecha(ayer);
    
    const tipoFlujoTexto = serie.tipoFlujo === 'E' ? 'Entradas' : 'Salidas';
    
    // Renderizar fila de la tabla con valores D7 a D1 (de más antiguo a más reciente)
    tableBody.innerHTML = `
        <tr class="${nivelClass}">
            <td style="font-weight: 600;">${tipoFlujoTexto}</td>
            <td>${fechaControl}</td>
            <td>${serie.nacionalidadNombre || getNombrePaisCompleto(serie.nacionalidad)}</td>
            <td>${serie.etareo || 'N/A'}</td>
            <td>${serie.sexo}</td>
            ${valoresDias.map((valor, idx) => {
                // D7 es el más antiguo (índice 0), D1 es el más reciente (índice 6)
                const esReciente = idx >= 4; // D4, D3, D2, D1 son más recientes
                if (valor === 1) {
                    return `<td style="text-align: center;"><span style="display: inline-block; width: 16px; height: 16px; border-radius: 50%; background-color: #EF4444; border: 1px solid #EF4444;"></span></td>`;
                } else {
                    return `<td style="text-align: center;"><span style="display: inline-block; width: 16px; height: 16px; border-radius: 50%; background-color: #ffffff; border: 1px solid #999;"></span></td>`;
                }
            }).join('')}
            <td>
                <span style="display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 10px; font-weight: 600; background: ${riesgoColor}; color: ${pr > 2 ? '#fff' : '#000'};">
                    ${riesgo}
                </span>
            </td>
        </tr>
    `;
    
    // Aplicar estilos de texto según nivel
    const row = tableBody.querySelector('tr');
    if (row) {
        const tds = row.querySelectorAll('td');
        tds.forEach(td => {
            if (nivelClass === 'alert-nivel-1' || nivelClass === 'alert-nivel-4') {
                td.style.color = '#fff';
            } else {
                td.style.color = '#000';
            }
        });
    }
    
    // Mostrar la tabla
    tableContainer.style.display = 'block';
    
    // Log para debugging
    console.log('📊 Cálculos de la serie:', {
        valoresDias: valoresDias,
        frecuencia: frecuencia,
        persistencia: persistencia,
        pf: pf,
        pp: pp,
        pr: pr,
        riesgo: riesgo
    });
}

// ============================================================================
// FUNCIONES DE GRÁFICOS MOVIDAS A graficos_series.js
// Las funciones loadSerieTemporalChart, renderGraficoSerieTemporal, 
// renderGraficoRegistros y renderSerieTable ahora están en graficos_series.js
// ============================================================================
// NOTA: Todas las funciones de gráficos están ahora en graficos_series.js
// Este archivo solo mantiene la referencia para compatibilidad
// Las funciones loadSerieTemporalChart, renderGraficoSerieTemporal, 
// renderGraficoRegistros y renderSerieTable están en graficos_series.js

// Agregar delegación de eventos en el contenedor como respaldo (dentro de setupPopupButtons)
function attachPopupDelegation() {
    const popupContainer = document.querySelector('.esri-popup__content') || 
                           document.querySelector('.esri-popup__main-container') ||
                           document.querySelector('.esri-popup');
    
    if (popupContainer && !popupContainer.hasAttribute('data-delegation-attached')) {
        console.log('🔧 Agregando delegación de eventos al contenedor del popup');
        popupContainer.addEventListener('click', function(e) {
            const clickedBtn = e.target.closest('.popup-btn-enviar');
            if (clickedBtn) {
                console.log('🎯 Click detectado mediante delegación en:', clickedBtn.id);
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                
                // Obtener datos del botón o del popup actual
                let nombre = clickedBtn.getAttribute('data-nombre');
                let codigo = clickedBtn.getAttribute('data-codigo');
                let anomalias = parseInt(clickedBtn.getAttribute('data-anomalias'));
                let coordenadasStr = clickedBtn.getAttribute('data-coordenadas');
                
                // Si los atributos están vacíos, intentar obtenerlos del popup actual
                if (!nombre || !codigo || isNaN(anomalias)) {
                    console.log('⚠️ Atributos faltantes en botón, obteniendo del popup...');
                    if (mapView && mapView.popup && mapView.popup.selectedFeature) {
                        const selectedGraphic = mapView.popup.selectedFeature;
                        if (selectedGraphic && selectedGraphic.attributes) {
                            const attrs = selectedGraphic.attributes;
                            nombre = nombre || attrs.nombre || 'Puesto de Control';
                            codigo = codigo || attrs.codigo || 'N/A';
                            anomalias = isNaN(anomalias) ? (parseInt(attrs.anomalias) || 0) : anomalias;
                            if (!coordenadasStr && attrs.coordenadas) {
                                coordenadasStr = typeof attrs.coordenadas === 'string' 
                                    ? attrs.coordenadas 
                                    : JSON.stringify(attrs.coordenadas);
                            }
                            console.log('✅ Datos obtenidos del selectedFeature:', { nombre, codigo, anomalias });
                        }
                    }
                }
                
                let coordenadas = [];
                try {
                    if (coordenadasStr) {
                        coordenadas = JSON.parse(coordenadasStr);
                    }
                } catch (err) {
                    console.warn('Error al parsear coordenadas:', err);
                }
                
                // Validar que tengamos datos mínimos
                if (nombre && codigo && !isNaN(anomalias)) {
                    enviarCorreoAlertas(nombre, codigo, anomalias, coordenadas);
                } else {
                    console.error('❌ No se pudieron obtener los datos necesarios para enviar el correo');
                }
            }
        });
        
        popupContainer.setAttribute('data-delegation-attached', 'true');
    }
}

// Función renderSerieTable movida a graficos_series.js
// Esta función ahora está en el archivo graficos_series.js

// Función para enviar correo de alerta con series de riesgo Medio/Alto
function enviarCorreoAlertaConSeries(nombre, codigo, anomalias, coordenadas, codigoId, seriesRiesgo) {
    const statusDiv = document.getElementById('panelCorreoStatus');
    if (statusDiv) {
        statusDiv.style.display = 'block';
        statusDiv.innerHTML = '<span style="color: #ffc107;">⏳ Enviando correo...</span>';
    }
    
    const btnEnviar = document.getElementById('panelBtnEnviarCorreo');
    if (btnEnviar) {
        btnEnviar.setAttribute('data-disabled', 'true');
        btnEnviar.disabled = true;
        btnEnviar.style.background = 'linear-gradient(135deg, #999 0%, #777 100%)';
        btnEnviar.style.cursor = 'not-allowed';
        btnEnviar.innerHTML = '<span style="font-size: 18px;">⏳</span><span>Enviando...</span>';
    }
    
    // Preparar datos con series
    const data = {
        puesto_nombre: nombre,
        puesto_codigo: codigo,
        anomalias: anomalias,
        coordenadas: coordenadas,
        series_riesgo: seriesRiesgo || []
    };
    
    const csrfToken = getCookie('csrftoken');
    
    // Enviar petición al servidor
    fetch('/api/enviar-correo/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken || ''
        },
        body: JSON.stringify(data)
    })
    .then(response => response.json())
    .then(result => {
        if (result.success) {
            if (statusDiv) {
                statusDiv.innerHTML = '<span style="color: #28a745;">✅ Correo enviado correctamente</span>';
            }
        } else {
            if (statusDiv) {
                statusDiv.innerHTML = `<span style="color: #dc3545;">❌ Error: ${result.error || 'Error desconocido'}</span>`;
            }
        }
        
        if (btnEnviar) {
            btnEnviar.removeAttribute('data-disabled');
            btnEnviar.disabled = false;
            btnEnviar.style.background = 'linear-gradient(135deg, #28a745 0%, #20c997 50%, #28a745 100%)';
            btnEnviar.style.cursor = 'pointer';
            btnEnviar.innerHTML = '<span style="font-size: 18px;">📧</span><span>Enviar Notificación por Correo</span>';
        }
    })
    .catch(error => {
        console.error('❌ Error al enviar correo:', error);
        if (statusDiv) {
            statusDiv.innerHTML = '<span style="color: #dc3545;">❌ Error al enviar correo</span>';
        }
        if (btnEnviar) {
            btnEnviar.removeAttribute('data-disabled');
            btnEnviar.disabled = false;
            btnEnviar.style.background = 'linear-gradient(135deg, #28a745 0%, #20c997 50%, #28a745 100%)';
            btnEnviar.style.cursor = 'pointer';
            btnEnviar.innerHTML = '<span style="font-size: 18px;">📧</span><span>Enviar Notificación por Correo</span>';
        }
    });
}

// Función para enviar correo de alerta
function enviarCorreoAlerta(nombre, codigo, anomalias, coordenadas, codigoId) {
    console.log('📨 enviarCorreoAlerta llamado con:', { nombre, codigo, anomalias, coordenadas, codigoId });
    
    // Asegurar que codigoId sea válido
    const codigoValido = codigoId || codigo || 'N/A';
    const btnId = `btnEnviarCorreo_${codigoValido}`;
    const statusId = `correoStatus_${codigoValido}`;
    
    console.log('🔍 Buscando botón con ID:', btnId);
    let btnEnviar = document.getElementById(btnId);
    let statusDiv = document.getElementById(statusId);
    
    // Si no se encuentra por ID, buscar por clase dentro del popup
    if (!btnEnviar) {
        console.log('⚠️ Botón no encontrado por ID, buscando por clase en popup...');
        const popupContainer = document.querySelector('.esri-popup__content') || 
                               document.querySelector('.esri-popup__main-container') ||
                               document.querySelector('.esri-popup');
        
        if (popupContainer) {
            const botonesEnPopup = popupContainer.querySelectorAll('.popup-btn-enviar');
            if (botonesEnPopup.length > 0) {
                // Buscar el botón que coincida con el código
                for (let btn of botonesEnPopup) {
                    const btnCodigo = btn.getAttribute('data-codigo');
                    if (btnCodigo === codigoValido || btnCodigo === codigo || btnCodigo === codigoId) {
                        btnEnviar = btn;
                        console.log('✅ Botón encontrado por data-codigo:', btnCodigo);
                        break;
                    }
                }
                // Si no se encontró por código, usar el primer botón visible
                if (!btnEnviar && botonesEnPopup.length > 0) {
                    btnEnviar = botonesEnPopup[0];
                    console.log('⚠️ Usando primer botón encontrado (sin coincidencia de código)');
                }
            }
        }
    }
    
    // Si aún no se encuentra, buscar en todo el documento
    if (!btnEnviar) {
        console.log('🔍 Buscando en todo el documento...');
        const todosLosBotones = document.querySelectorAll('.popup-btn-enviar');
        console.log(`Encontrados ${todosLosBotones.length} botones con clase popup-btn-enviar`);
        todosLosBotones.forEach((btn, idx) => {
            console.log(`  Botón ${idx + 1}: ID=${btn.id || '(vacío)'}, data-codigo=${btn.getAttribute('data-codigo') || '(vacío)'}, visible=${btn.offsetParent !== null}`);
        });
        
        // Usar el primer botón visible si existe
        if (todosLosBotones.length > 0) {
            for (let btn of todosLosBotones) {
                if (btn.offsetParent !== null) {
                    btnEnviar = btn;
                    console.log('✅ Usando primer botón visible encontrado');
                    break;
                }
            }
        }
    }
    
    if (!btnEnviar) {
        console.error('❌ No se pudo encontrar el botón del popup');
        alert('Error: No se pudo encontrar el botón de envío. Por favor, cierre y vuelva a abrir el popup.');
        return;
    }
    
    // Si el botón no tiene ID, asignarle uno
    if (!btnEnviar.id) {
        btnEnviar.id = btnId;
        console.log('✅ ID asignado al botón:', btnId);
    }
    
    // Buscar statusDiv si no se encontró
    if (!statusDiv) {
        statusDiv = document.getElementById(statusId);
        if (!statusDiv) {
            // Crear el div de status si no existe
            statusDiv = document.createElement('div');
            statusDiv.id = statusId;
            statusDiv.className = 'popup-status';
            statusDiv.style.display = 'none';
            btnEnviar.parentNode.insertBefore(statusDiv, btnEnviar.nextSibling);
        }
    }
    
    console.log('✅ Botón encontrado:', btnEnviar.id || '(sin ID)', btnEnviar);
    
    // Mostrar div de estado
    if (statusDiv) {
        statusDiv.style.display = 'block';
    }
    
    // Deshabilitar botón y mostrar loading (usar data-disabled para divs)
    btnEnviar.setAttribute('data-disabled', 'true');
    if (btnEnviar.disabled !== undefined) {
        btnEnviar.disabled = true;
    }
    btnEnviar.style.background = 'linear-gradient(135deg, #999 0%, #777 100%)';
    btnEnviar.style.cursor = 'not-allowed';
    btnEnviar.innerHTML = '<span class="popup-icon">⏳</span><span>Enviando...</span>';
    
    if (statusDiv) {
        statusDiv.className = 'popup-status loading';
        statusDiv.innerHTML = '⏳ Enviando correo a los destinatarios...';
    }
    
    // Preparar datos
    const data = {
        puesto_nombre: nombre,
        puesto_codigo: codigo,
        anomalias: anomalias,
        coordenadas: coordenadas
    };
    
    console.log('📤 Enviando petición fetch a /api/enviar-correo/');
    console.log('📤 Datos a enviar:', data);
    const csrfToken = getCookie('csrftoken');
    console.log('🔐 CSRF Token:', csrfToken ? 'Encontrado' : 'NO ENCONTRADO');
    
    // Enviar petición al servidor
    fetch('/api/enviar-correo/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken || ''
        },
        body: JSON.stringify(data)
    })
    .then(async response => {
        // Leer el body de la respuesta UNA SOLA VEZ
        let responseData;
        
        try {
            // Leer como JSON (una sola vez)
            responseData = await response.json();
        } catch (e) {
            // Si falla al parsear JSON, crear objeto de error
            console.error('❌ Error al parsear respuesta JSON:', e);
            responseData = { 
                success: false, 
                error: `Error al procesar respuesta del servidor: ${response.status}` 
            };
        }
        
        // Si hay error HTTP, lanzar excepción con el mensaje
        if (!response.ok) {
            const errorMessage = responseData.error || responseData.message || `HTTP error! status: ${response.status}`;
            console.error('❌ Error del servidor:', responseData);
            throw new Error(errorMessage);
        }
        
        // Si es exitoso, retornar los datos
        console.log('✅ Respuesta del servidor exitosa:', responseData);
        return responseData;
    })
    .then(result => {
        if (result.success) {
            // Éxito
            btnEnviar.style.background = 'linear-gradient(135deg, #4caf50 0%, #45a049 100%)';
            btnEnviar.innerHTML = '<span class="popup-icon">✅</span><span>Correo Enviado</span>';
            
            if (statusDiv) {
                statusDiv.className = 'popup-status success';
                statusDiv.innerHTML = `✓ ${result.message}<br><small>Enviado a ${result.destinatarios ? result.destinatarios.length : 0} destinatarios</small>`;
            }
            
            // Restaurar botón después de 4 segundos
            setTimeout(() => {
                btnEnviar.removeAttribute('data-disabled');
                if (btnEnviar.disabled !== undefined) {
                    btnEnviar.disabled = false;
                }
                btnEnviar.style.background = 'linear-gradient(135deg, #28a745 0%, #20c997 50%, #28a745 100%)';
                btnEnviar.style.cursor = 'pointer';
                btnEnviar.innerHTML = '<span class="popup-icon">📧</span><span>Enviar Notificación por Correo</span>';
                if (statusDiv) {
                    statusDiv.style.display = 'none';
                    statusDiv.innerHTML = '';
                }
            }, 4000);
        } else {
            // Error
            btnEnviar.removeAttribute('data-disabled');
            if (btnEnviar.disabled !== undefined) {
                btnEnviar.disabled = false;
            }
            btnEnviar.style.background = 'linear-gradient(135deg, #f44336 0%, #d32f2f 100%)';
            btnEnviar.style.cursor = 'pointer';
            btnEnviar.innerHTML = '<span class="popup-icon">❌</span><span>Error al Enviar</span>';
            
            if (statusDiv) {
                statusDiv.className = 'popup-status error';
                statusDiv.innerHTML = `✗ Error: ${result.error || 'Error desconocido'}`;
            }
            
            // Restaurar después de 5 segundos
            setTimeout(() => {
                btnEnviar.style.background = 'linear-gradient(135deg, #28a745 0%, #20c997 50%, #28a745 100%)';
                btnEnviar.innerHTML = '<span class="popup-icon">📧</span><span>Enviar Notificación por Correo</span>';
                if (statusDiv) {
                    statusDiv.style.display = 'none';
                    statusDiv.innerHTML = '';
                }
            }, 5000);
        }
    })
    .catch(error => {
        console.error('❌ Error al enviar correo:', error);
        console.error('❌ Mensaje de error:', error.message);
        
        btnEnviar.removeAttribute('data-disabled');
        if (btnEnviar.disabled !== undefined) {
            btnEnviar.disabled = false;
        }
        btnEnviar.style.background = 'linear-gradient(135deg, #f44336 0%, #d32f2f 100%)';
        btnEnviar.style.cursor = 'pointer';
        btnEnviar.innerHTML = '<span class="popup-icon">❌</span><span>Error al Enviar</span>';
        
        // Mostrar mensaje de error más detallado
        let errorMessage = 'Error de conexión. Verifique su conexión a internet e intente nuevamente.';
        if (error.message && error.message !== 'HTTP error! status: 500') {
            errorMessage = error.message;
        } else if (error.message && error.message.includes('500')) {
            errorMessage = 'Error del servidor (500). Revise los logs del servidor para más detalles.';
        }
        
        if (statusDiv) {
            statusDiv.className = 'popup-status error';
            statusDiv.style.display = 'block';
            statusDiv.innerHTML = `✗ ${errorMessage}`;
        }
        
        // Restaurar después de 8 segundos (más tiempo para leer el error)
        setTimeout(() => {
            btnEnviar.style.background = 'linear-gradient(135deg, #28a745 0%, #20c997 50%, #28a745 100%)';
            btnEnviar.innerHTML = '<span class="popup-icon">📧</span><span>Enviar Notificación por Correo</span>';
            if (statusDiv) {
                statusDiv.style.display = 'none';
                statusDiv.innerHTML = '';
            }
        }, 8000);
    });
}

// Función auxiliar para obtener cookie CSRF
function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

// Función para filtrar marcadores según nivel de riesgo
function filterMarkersByRiskLevel() {
    if (!alertLayer || !map) {
        console.warn('⚠️ No hay capa de alertas o mapa disponible');
        return;
    }
    
    // Obtener estado de los controles
    const toggleVerde = document.getElementById('toggleVerdeAlert');
    const toggleAmbar = document.getElementById('toggleAmbarAlert');
    const toggleRojo = document.getElementById('toggleRojoAlert');
    
    const verdeActivo = toggleVerde?.checked !== false;
    const ambarActivo = toggleAmbar?.checked !== false;
    const rojoActivo = toggleRojo?.checked !== false;
    
    // Guardar estado de los filtros
    alertFiltersState.verde = verdeActivo;
    alertFiltersState.ambar = ambarActivo;
    alertFiltersState.rojo = rojoActivo;
    
    console.log('🔍 Filtrando marcadores:', {
        verde: verdeActivo,
        ambar: ambarActivo,
        rojo: rojoActivo
    });
    
    // Verificar que la capa existe antes de filtrar
    if (!alertLayer || !alertLayer.graphics) {
        console.warn('⚠️ La capa de alertas no está disponible para filtrar');
        return;
    }
    
    // Filtrar gráficos según nivel de riesgo
    alertLayer.graphics.forEach(graphic => {
        const nivelRiesgo = graphic.attributes?.nivel_riesgo || 'Bajo';
        let visible = false;
        
        // Determinar visibilidad según el nivel de riesgo
        if (nivelRiesgo === 'Bajo' && verdeActivo) {
            visible = true;
        } else if (nivelRiesgo === 'Medio' && ambarActivo) {
            visible = true;
        } else if (nivelRiesgo === 'Alto' && rojoActivo) {
            visible = true;
        }
        
        // Mostrar/ocultar el gráfico
        if (visible) {
            graphic.visible = true;
            if (graphic.symbol) {
                graphic.symbol.color[3] = 1; // Opacidad completa
            }
        } else {
            graphic.visible = false;
            if (graphic.symbol) {
                graphic.symbol.color[3] = 0; // Completamente transparente
            }
        }
    });
    
    // También filtrar los puntos animados si existen
    if (window.animatedPointsLayer) {
        window.animatedPointsLayer.graphics.forEach(graphic => {
            const depId = graphic.attributes?.depId;
            if (depId) {
                // Buscar el gráfico principal correspondiente
                const mainGraphic = alertLayer.graphics.find(g => g.attributes?.id === depId);
                if (mainGraphic) {
                    graphic.visible = mainGraphic.visible;
                    if (graphic.symbol) {
                        graphic.symbol.color[3] = mainGraphic.visible ? 0.3 : 0;
                    }
                }
            }
        });
    }
    
    console.log('✅ Filtrado completado');
}

// Inicializar controles flotantes de niveles de alerta
function initFloatingAlertControls() {
    const toggleVerde = document.getElementById('toggleVerdeAlert');
    const toggleAmbar = document.getElementById('toggleAmbarAlert');
    const toggleRojo = document.getElementById('toggleRojoAlert');
    
    if (toggleVerde) {
        toggleVerde.addEventListener('change', function() {
            console.log('🟢 Toggle Verde:', this.checked);
            filterMarkersByRiskLevel();
        });
    }
    
    if (toggleAmbar) {
        toggleAmbar.addEventListener('change', function() {
            console.log('🟡 Toggle Ámbar:', this.checked);
            filterMarkersByRiskLevel();
        });
    }
    
    if (toggleRojo) {
        toggleRojo.addEventListener('change', function() {
            console.log('🔴 Toggle Rojo:', this.checked);
            filterMarkersByRiskLevel();
        });
    }
    
    console.log('✅ Controles flotantes de alertas inicializados');
}

// Inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFloatingAlertControls);
} else {
    initFloatingAlertControls();
}

// También inicializar después de que se cargue el mapa
if (typeof window !== 'undefined') {
    window.initFloatingAlertControls = initFloatingAlertControls;
}

