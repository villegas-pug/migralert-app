// Dashboard JavaScript
document.addEventListener('DOMContentLoaded', function() {
    // Variables globales
    let mapView = null;
    let dependenciasLayer = null;
    let sidebarOpen = false;
    let bottomPanelCollapsed = false;
    let lineChart = null;
    let barChart = null;
    let selectedAlertLevel = null;
    
    // Inicializar aplicación
    initApp();
    
    function initApp() {
        initSidebar();
        initControlButtons();
        initMap();
        initFilters();
        initEventListeners();
        initBottomPanel();
        initCharts();
        loadDependenciasData();
    }
    
    // Inicializar sidebar
    function initSidebar() {
        const toggleBtn = document.getElementById('toggleSidebarBtn');
        const sidebar = document.getElementById('sidebar');
        const mainContent = document.getElementById('mainContent');
        const closeBtn = document.getElementById('toggleSidebar');
        
        toggleBtn.addEventListener('click', function() {
            toggleSidebar();
        });
        
        closeBtn.addEventListener('click', function() {
            closeSidebar();
        });
        
        // Cerrar sidebar al hacer clic fuera
        document.addEventListener('click', function(e) {
            if (sidebarOpen && !sidebar.contains(e.target) && !toggleBtn.contains(e.target)) {
                closeSidebar();
            }
        });
    }
    
    function toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        const mainContent = document.getElementById('mainContent');
        
        sidebarOpen = !sidebarOpen;
        
        if (sidebarOpen) {
            sidebar.classList.add('show');
            mainContent.classList.add('sidebar-open');
        } else {
            sidebar.classList.remove('show');
            mainContent.classList.remove('sidebar-open');
        }
    }
    
    function closeSidebar() {
        const sidebar = document.getElementById('sidebar');
        const mainContent = document.getElementById('mainContent');
        
        sidebarOpen = false;
        sidebar.classList.remove('show');
        mainContent.classList.remove('sidebar-open');
    }
    
    // Inicializar botones de control
    function initControlButtons() {
        const wolfButton = document.getElementById('wolfButton');
        const yellowButton = document.getElementById('yellowButton');
        const orangeButton = document.getElementById('orangeButton');
        const redButton = document.getElementById('redButton');
        
        if (wolfButton) {
            wolfButton.addEventListener('click', function() {
                toggleWolfButton();
            });
        }
        
        if (yellowButton) {
            yellowButton.addEventListener('click', function() {
                selectAlertLevel('yellow', yellowButton);
            });
        }
        
        if (orangeButton) {
            orangeButton.addEventListener('click', function() {
                selectAlertLevel('orange', orangeButton);
            });
        }
        
        if (redButton) {
            redButton.addEventListener('click', function() {
                selectAlertLevel('red', redButton);
            });
        }
    }
    
    // Alternar botón de lobo
    function toggleWolfButton() {
        const wolfButton = document.getElementById('wolfButton');
        wolfButton.classList.toggle('active');
        
        if (wolfButton.classList.contains('active')) {
            showSuccess('Control Principal Activado');
            // Aquí puedes agregar lógica adicional cuando se active el control principal
        } else {
            showSuccess('Control Principal Desactivado');
        }
    }
    
    // Seleccionar nivel de alerta
    function selectAlertLevel(level, button) {
        // Remover clase active de todos los botones de color
        document.querySelectorAll('.color-button').forEach(btn => {
            btn.classList.remove('active');
        });
        
        // Agregar clase active al botón seleccionado
        button.classList.add('active');
        
        // Actualizar variable global
        selectedAlertLevel = level;
        
        // Mostrar mensaje según el nivel
        const messages = {
            'yellow': 'Nivel Amarillo: Alerta Baja',
            'orange': 'Nivel Naranja: Alerta Media',
            'red': 'Nivel Rojo: Alerta Alta'
        };
        
        showSuccess(messages[level]);
        
        // Aplicar filtros con el nuevo nivel de alerta
        aplicarFiltros();
    }
    
    // Inicializar mapa con ArcGIS
    function initMap() {
    // Prevenir inicialización si está deshabilitado
    if (window.preventMapInit === true) {
        console.log('Mapa deshabilitado - preventMapInit está activo');
        return;
    }
    
    // Verificar que el contenedor del mapa existe
    const mapContainer = document.getElementById('viewDiv') || document.getElementById('mapView');
    if (!mapContainer) {
        console.log('Contenedor del mapa no encontrado - mapa deshabilitado');
        return;
    }
        require([
            "esri/Map",
            "esri/views/MapView",
            "esri/layers/FeatureLayer",
            "esri/layers/TileLayer",
            "esri/Graphic",
            "esri/geometry/Point",
            "esri/symbols/SimpleMarkerSymbol",
            "esri/PopupTemplate",
            "esri/widgets/Legend",
            "esri/widgets/ScaleBar",
            "esri/widgets/Fullscreen"
        ], function(Map, MapView, FeatureLayer, TileLayer, Graphic, Point, SimpleMarkerSymbol, PopupTemplate, Legend, ScaleBar, Fullscreen) {
            
            // Crear mapa base
            const map = new Map({
                basemap: "streets-navigation-vector"
            });
            
            // Crear vista del mapa centrada en Perú
            mapView = new MapView({
                container: "mapView",
                map: map,
                center: [-75.0152, -9.1900], // Centro de Perú
                zoom: 6,
                constraints: {
                    rotationEnabled: false
                }
            });
            
            // Agregar widgets
            const legend = new Legend({
                view: mapView,
                container: document.createElement("div")
            });
            
            // Configurar z-index de la leyenda
            legend.container.style.zIndex = "2";
            
            const scaleBar = new ScaleBar({
                view: mapView,
                unit: "metric"
            });
            
            // Configurar z-index del scaleBar solo si el contenedor existe
            if (scaleBar && scaleBar.container) {
                scaleBar.container.style.zIndex = "2";
            } else {
                console.warn('scaleBar.container no disponible - el mapa puede no estar completamente inicializado');
            }
            
            const fullscreen = new Fullscreen({
                view: mapView
            });
            
            // Configurar z-index del fullscreen
            fullscreen.container.style.zIndex = "2";
            
            mapView.ui.add(scaleBar, "bottom-left");
            mapView.ui.add(fullscreen, "top-right");
            
            // Configurar controles del mapa
            initMapControls();
            
            console.log("Mapa inicializado correctamente");
        });
    }
    
    // Inicializar controles del mapa
    function initMapControls() {
        const zoomInBtn = document.getElementById('zoomIn');
        const zoomOutBtn = document.getElementById('zoomOut');
        const resetViewBtn = document.getElementById('resetView');
        const toggleSatelliteBtn = document.getElementById('toggleSatellite');
        const toggleTerrainBtn = document.getElementById('toggleTerrain');
        
        if (zoomInBtn) {
            zoomInBtn.addEventListener('click', function() {
                if (mapView) {
                    mapView.goTo({
                        zoom: mapView.zoom + 1
                    });
                }
            });
        }
        
        if (zoomOutBtn) {
            zoomOutBtn.addEventListener('click', function() {
                if (mapView) {
                    mapView.goTo({
                        zoom: mapView.zoom - 1
                    });
                }
            });
        }
        
        if (resetViewBtn) {
            resetViewBtn.addEventListener('click', function() {
                if (mapView) {
                    mapView.goTo({
                        center: [-75.0152, -9.1900],
                        zoom: 6
                    });
                }
            });
        }
        
        if (toggleSatelliteBtn) {
            toggleSatelliteBtn.addEventListener('click', function() {
                if (mapView) {
                    mapView.map.basemap = "satellite";
                }
            });
        }
        
        if (toggleTerrainBtn) {
            toggleTerrainBtn.addEventListener('click', function() {
                if (mapView) {
                    mapView.map.basemap = "terrain";
                }
            });
        }
    }
    
    // Cargar datos de dependencias
    function loadDependenciasData() {
        showLoading();
        
        fetch('/api/datos-mapa/')
            .then(response => response.json())
            .then(data => {
                addDependenciasToMap(data.dependencias);
                hideLoading();
            })
            .catch(error => {
                console.error('Error cargando datos:', error);
                hideLoading();
                showError('Error al cargar los datos del mapa');
            });
    }
    
    // Agregar dependencias al mapa
    function addDependenciasToMap(dependencias) {
        require([
            "esri/Graphic",
            "esri/geometry/Point",
            "esri/symbols/SimpleMarkerSymbol",
            "esri/PopupTemplate"
        ], function(Graphic, Point, SimpleMarkerSymbol, PopupTemplate) {
            
            if (!mapView) return;
            
            // Limpiar capa anterior si existe
            if (dependenciasLayer) {
                mapView.graphics.removeAll();
            }
            
            // Crear símbolos para diferentes tipos
            const symbolPrincipal = new SimpleMarkerSymbol({
                color: "#dc3545",
                size: 12,
                outline: {
                    color: "white",
                    width: 2
                }
            });
            
            const symbolRegional = new SimpleMarkerSymbol({
                color: "#fd7e14",
                size: 10,
                outline: {
                    color: "white",
                    width: 2
                }
            });
            
            const symbolPuesto = new SimpleMarkerSymbol({
                color: "#20c997",
                size: 8,
                outline: {
                    color: "white",
                    width: 2
                }
            });
            
            // Agregar cada dependencia al mapa
            dependencias.forEach(function(dep) {
                const point = new Point({
                    longitude: dep.lng,
                    latitude: dep.lat
                });
                
                // Determinar símbolo basado en el tipo de dependencia
                let symbol = symbolPrincipal;
                if (dep.nombre.toLowerCase().includes('regional')) {
                    symbol = symbolRegional;
                } else if (dep.nombre.toLowerCase().includes('puesto')) {
                    symbol = symbolPuesto;
                }
                
                // Crear template del popup
                const popupTemplate = new PopupTemplate({
                    title: dep.nombre,
                    content: `
                        <div class="popup-content">
                            <p><strong>Código:</strong> ${dep.codigo}</p>
                            <p><strong>Ciudad:</strong> ${dep.ciudad}</p>
                            <p><strong>Estado:</strong> ${dep.estado}</p>
                            <p><strong>Dirección:</strong> ${dep.direccion}</p>
                            <p><strong>Teléfono:</strong> ${dep.telefono}</p>
                            <p><strong>Email:</strong> ${dep.email}</p>
                        </div>
                    `
                });
                
                const graphic = new Graphic({
                    geometry: point,
                    symbol: symbol,
                    popupTemplate: popupTemplate,
                    attributes: dep
                });
                
                mapView.graphics.add(graphic);
            });
            
            console.log(`${dependencias.length} dependencias agregadas al mapa`);
        });
    }
    
    // Inicializar filtros
    function initFilters() {
        const aplicarBtn = document.getElementById('aplicarFiltros');
        const limpiarBtn = document.getElementById('limpiarFiltros');
        
        if (aplicarBtn) {
            aplicarBtn.addEventListener('click', aplicarFiltros);
        }
        
        if (limpiarBtn) {
            limpiarBtn.addEventListener('click', limpiarFiltros);
        }
    }
    
    // Aplicar filtros
    function aplicarFiltros() {
        const tipoFlujo = document.getElementById('filtroTipoFlujo').value;
        const dependencia = document.getElementById('filtroDependencia').value;
        const edadSexo = document.getElementById('filtroEdadSexo').value;
        const fechas = document.getElementById('filtroFechas').value;
        const calendarios = document.getElementById('filtroCalendarios').value;
        const pais = document.getElementById('filtroPais').value;
        const estado = document.getElementById('filtroEstado').value;
        const dependencia2 = document.getElementById('filtroDependencia2').value;
        
        showLoading();
        
        // Construir URL con filtros
        let url = '/api/datos-mapa/';
        const params = new URLSearchParams();
        
        if (tipoFlujo) params.append('tipo_flujo', tipoFlujo);
        if (dependencia) params.append('dependencia', dependencia);
        if (edadSexo) params.append('edad_sexo', edadSexo);
        if (fechas) params.append('fechas', fechas);
        if (calendarios) params.append('calendarios', calendarios);
        if (pais) params.append('pais', pais);
        if (estado) params.append('estado', estado);
        if (dependencia2) params.append('dependencia2', dependencia2);
        if (selectedAlertLevel) params.append('alert_level', selectedAlertLevel);
        
        if (params.toString()) {
            url += '?' + params.toString();
        }
        
        fetch(url)
            .then(response => response.json())
            .then(data => {
                addDependenciasToMap(data.dependencias);
                actualizarEstadisticas(data.dependencias);
                actualizarIndicadores(data);
                hideLoading();
            })
            .catch(error => {
                console.error('Error aplicando filtros:', error);
                hideLoading();
                showError('Error al aplicar los filtros');
            });
    }
    
    // Limpiar filtros
    function limpiarFiltros() {
        document.getElementById('filtroTipoFlujo').value = '';
        document.getElementById('filtroDependencia').value = '';
        document.getElementById('filtroEdadSexo').value = '';
        document.getElementById('filtroFechas').value = '';
        document.getElementById('filtroCalendarios').value = '';
        document.getElementById('filtroPais').value = '';
        document.getElementById('filtroEstado').value = '';
        document.getElementById('filtroDependencia2').value = '';
        
        loadDependenciasData();
    }
    
    // Actualizar estadísticas
    function actualizarEstadisticas(dependencias) {
        const totalDependencias = document.getElementById('totalDependencias');
        const totalAreas = document.getElementById('totalAreas');
        const totalPuestos = document.getElementById('totalPuestos');
        
        if (totalDependencias) {
            totalDependencias.textContent = dependencias.length;
        }
        
        // Aquí podrías agregar más lógica para calcular áreas y puestos filtrados
    }
    
    // Actualizar indicadores
    function actualizarIndicadores(data) {
        const totalPersonas = document.getElementById('totalPersonas');
        const totalAlertas = document.getElementById('totalAlertas');
        const totalPuntos = document.getElementById('totalPuntos');
        const tiempoPromedio = document.getElementById('tiempoPromedio');
        
        if (totalPersonas) {
            totalPersonas.textContent = data.total_personas || '1,247';
        }
        
        if (totalAlertas) {
            totalAlertas.textContent = data.total_alertas || '89';
        }
        
        if (totalPuntos) {
            totalPuntos.textContent = data.total_puntos || '156';
        }
        
        if (tiempoPromedio) {
            tiempoPromedio.textContent = data.tiempo_promedio || '2.3h';
        }
    }
    
    // Inicializar event listeners
    function initEventListeners() {
        // Cerrar panel de información
        const closeInfoBtn = document.getElementById('closeInfoPanel');
        if (closeInfoBtn) {
            closeInfoBtn.addEventListener('click', function() {
                const infoPanel = document.getElementById('infoPanel');
                if (infoPanel) {
                    infoPanel.style.display = 'none';
                }
            });
        }
        
        // Cerrar modal
        const modal = document.getElementById('dependenciaModal');
        if (modal) {
            modal.addEventListener('hidden.bs.modal', function() {
                // Limpiar contenido del modal
                const modalBody = document.getElementById('modalBody');
                if (modalBody) {
                    modalBody.innerHTML = '';
                }
            });
        }
        
        // Event listeners para el dropdown de usuario
        initUserDropdown();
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
        
        // Configurar ícono inicial (chevron-down para indicar que está colapsado)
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
            // Ajustar z-index de widgets del mapa cuando el panel está colapsado
            adjustMapWidgetsZIndex(2);
        } else {
            bottomPanel.classList.remove('collapsed');
            bottomPanel.classList.add('expanded');
            icon.classList.remove('fa-chevron-down');
            icon.classList.add('fa-chevron-up');
            // Ajustar z-index de widgets del mapa cuando el panel está expandido
            adjustMapWidgetsZIndex(2);
        }
    }
    
    // Ajustar z-index de widgets del mapa
    function adjustMapWidgetsZIndex(zIndex) {
        const mapWidgets = document.querySelectorAll('.esri-widget, .esri-legend, .esri-expand, .esri-scale-bar');
        mapWidgets.forEach(widget => {
            widget.style.zIndex = zIndex;
        });
    }
    
    // Inicializar gráficos
    function initCharts() {
        initLineChart();
        initBarChart();
    }
    
    // Gráfico de líneas
    function initLineChart() {
        const ctx = document.getElementById('lineChart');
        if (!ctx) return;
        
        lineChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
                datasets: [{
                    label: 'Entrada',
                    data: [120, 190, 300, 500, 200, 300, 450, 600, 350, 400, 250, 180],
                    borderColor: '#1e3a8a',
                    backgroundColor: 'rgba(30, 58, 138, 0.1)',
                    tension: 0.4,
                    fill: true
                }, {
                    label: 'Salida',
                    data: [80, 150, 250, 400, 180, 280, 380, 500, 300, 350, 200, 150],
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4,
                    fill: true
                }, {
                    label: 'Alertas',
                    data: [10, 15, 25, 40, 20, 30, 35, 45, 30, 35, 25, 20],
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            usePointStyle: true,
                            padding: 10,
                            font: {
                                size: 10
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        },
                        ticks: {
                            font: {
                                size: 9
                            }
                        }
                    },
                    x: {
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        },
                        ticks: {
                            font: {
                                size: 9
                            }
                        }
                    }
                }
            }
        });
    }
    
    // Gráfico de barras
    function initBarChart() {
        const ctx = document.getElementById('barChart');
        if (!ctx) return;
        
        barChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Documentación', 'Seguridad', 'Salud', 'Otros'],
                datasets: [{
                    label: 'Alertas',
                    data: [45, 25, 15, 10],
                    backgroundColor: [
                        '#1e3a8a',
                        '#3b82f6',
                        '#10b981',
                        '#f59e0b'
                    ],
                    borderColor: [
                        '#1e3a8a',
                        '#3b82f6',
                        '#10b981',
                        '#f59e0b'
                    ],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        },
                        ticks: {
                            font: {
                                size: 9
                            }
                        }
                    },
                    x: {
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        },
                        ticks: {
                            font: {
                                size: 9
                            }
                        }
                    }
                }
            }
        });
    }
    
    // Inicializar dropdown de usuario
    function initUserDropdown() {
        const profileAction = document.getElementById('profileAction');
        const changePasswordAction = document.getElementById('changePasswordAction');
        const logoutAction = document.getElementById('logoutAction');
        
        if (profileAction) {
            profileAction.addEventListener('click', function(e) {
                e.preventDefault();
                showProfileModal();
            });
        }
        
        if (changePasswordAction) {
            changePasswordAction.addEventListener('click', function(e) {
                e.preventDefault();
                showChangePasswordModal();
            });
        }
        
        if (logoutAction) {
            // Eliminar cualquier listener anterior y cualquier atributo onclick
            logoutAction.removeAttribute('onclick');
            logoutAction.removeAttribute('href');
            logoutAction.href = '#';
            
            // Remover cualquier listener anterior clonando el elemento
            const newLogoutAction = logoutAction.cloneNode(true);
            logoutAction.parentNode.replaceChild(newLogoutAction, logoutAction);
            
            // Agregar nuestro listener con máxima prioridad
            newLogoutAction.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                e.cancelBubble = true;
                confirmLogout(e);
                return false;
            }, true); // Usar capture phase para interceptar antes que otros listeners
            
            // También prevenir el comportamiento por defecto en el elemento
            newLogoutAction.onclick = function(e) {
                e.preventDefault();
                e.stopPropagation();
                confirmLogout(e);
                return false;
            };
        }
    }
    
    // Mostrar modal de perfil
    function showProfileModal() {
        // Crear modal dinámico para perfil
        const modalHtml = `
            <div class="modal fade" id="profileModal" tabindex="-1">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">
                                <i class="fas fa-user-edit"></i> Mi Perfil
                            </h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="profile-info">
                                <div class="mb-3">
                                    <label class="form-label">Nombre Completo</label>
                                    <input type="text" class="form-control" value="${document.querySelector('.user-name').textContent}" readonly>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label">Usuario</label>
                                    <input type="text" class="form-control" value="${document.querySelector('.user-name').textContent}" readonly>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label">Email</label>
                                    <input type="email" class="form-control" value="usuario@migraciones.gob.pe" readonly>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label">Dependencia</label>
                                    <input type="text" class="form-control" value="Oficina Principal Lima" readonly>
                                </div>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button>
                            <button type="button" class="btn btn-primary">Editar Perfil</button>
                        </div>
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
        const modal = new bootstrap.Modal(document.getElementById('profileModal'));
        modal.show();
    }
    
    // Mostrar modal de cambio de contraseña
    function showChangePasswordModal() {
        const modalHtml = `
            <div class="modal fade" id="changePasswordModal" tabindex="-1">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">
                                <i class="fas fa-key"></i> Cambiar Contraseña
                            </h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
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
                                <div id="passwordError" class="alert alert-danger" style="display: none;"></div>
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                            <button type="button" class="btn btn-primary" onclick="changePassword()">Cambiar Contraseña</button>
                        </div>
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
        const modal = new bootstrap.Modal(document.getElementById('changePasswordModal'));
        modal.show();
    }
    
    // Confirmar cierre de sesión
    function confirmLogout(e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
        }
        
        // Asegurar que no haya ningún modal de logout antiguo
        const oldLogoutModal = document.getElementById('logoutModal');
        if (oldLogoutModal) {
            oldLogoutModal.remove();
        }
        
        // Eliminar cualquier función performLogout que pueda existir
        if (window.performLogout) {
            delete window.performLogout;
        }
        
        if (confirm('¿Está seguro que desea cerrar sesión?')) {
            // Asegurar que siempre use la ruta correcta - NUNCA /admin/logout/
            const logoutUrl = '/logout/';
            console.log('Redirigiendo a:', logoutUrl);
            
            // Usar replace en lugar de href para prevenir que el navegador use el historial
            window.location.replace(logoutUrl);
            return false;
        }
        return false;
    }
    
    // Función para cambiar contraseña
    window.changePassword = function() {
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
        const submitBtn = document.querySelector('#changePasswordModal .btn-primary');
        const cancelBtn = document.querySelector('#changePasswordModal .btn-secondary');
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
                showSuccess('Contraseña cambiada exitosamente');
                // Limpiar formulario
                currentPasswordEl.value = '';
                newPasswordEl.value = '';
                confirmPasswordEl.value = '';
                // Cerrar modal
                const modal = bootstrap.Modal.getInstance(document.getElementById('changePasswordModal'));
                if (modal) modal.hide();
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
    };
    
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
    
    // Mostrar loading
    function showLoading() {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.classList.add('show');
        }
    }
    
    // Ocultar loading
    function hideLoading() {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.classList.remove('show');
        }
    }
    
    // Mostrar error
    function showError(message) {
        // Crear notificación de error
        const notification = document.createElement('div');
        notification.className = 'alert alert-danger alert-dismissible fade show position-fixed';
        notification.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
        notification.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        
        document.body.appendChild(notification);
        
        // Auto-remover después de 5 segundos
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 5000);
    }
    
    // Mostrar éxito
    function showSuccess(message) {
        // Crear notificación de éxito
        const notification = document.createElement('div');
        notification.className = 'alert alert-success alert-dismissible fade show position-fixed';
        notification.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
        notification.innerHTML = `
            <i class="fas fa-check-circle"></i> ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        
        document.body.appendChild(notification);
        
        // Auto-remover después de 3 segundos
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 3000);
    }
    
    // Función para mostrar información de dependencia
    function mostrarInfoDependencia(dependencia) {
        const infoPanel = document.getElementById('infoPanel');
        const infoTitle = document.getElementById('infoTitle');
        const infoContent = document.getElementById('infoContent');
        
        if (infoPanel && infoTitle && infoContent) {
            infoTitle.textContent = dependencia.nombre;
            infoContent.innerHTML = `
                <div class="info-item">
                    <strong>Código:</strong> ${dependencia.codigo}
                </div>
                <div class="info-item">
                    <strong>Ciudad:</strong> ${dependencia.ciudad}
                </div>
                <div class="info-item">
                    <strong>Estado:</strong> ${dependencia.estado}
                </div>
                <div class="info-item">
                    <strong>Dirección:</strong> ${dependencia.direccion}
                </div>
                <div class="info-item">
                    <strong>Teléfono:</strong> ${dependencia.telefono}
                </div>
                <div class="info-item">
                    <strong>Email:</strong> ${dependencia.email}
                </div>
            `;
            
            infoPanel.style.display = 'block';
        }
    }
    
    // Exponer funciones globales
    window.mostrarInfoDependencia = mostrarInfoDependencia;
    window.toggleSidebar = toggleSidebar;
    window.closeSidebar = closeSidebar;
});
