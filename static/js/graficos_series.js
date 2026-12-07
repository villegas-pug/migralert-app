/**
 * ============================================================================
 * SISTEMA DE GRÁFICOS PARA SERIES TEMPORALES
 * Archivo independiente para manejar los gráficos de series seleccionadas
 * ============================================================================
 */

// Variables globales para los gráficos
let alertDetailChart = null;
let alertRegistrosChart = null;

// Función para obtener el nombre completo del país desde el código
// (Si la función ya existe en dashboard_webalertas.js, esta será una referencia)
function getNombrePaisCompletoGraficos(codigo) {
    // Intentar usar la función global si existe
    if (typeof getNombrePaisCompleto === 'function') {
        return getNombrePaisCompleto(codigo);
    }
    // Si no existe, usar mapeo local (simplificado para los países más comunes)
    const paisesComunes = {
        "BRA": "Brasil", "COL": "Colombia", "ECU": "Ecuador", "VEN": "Venezuela",
        "CHL": "Chile", "ARG": "Argentina", "PER": "Peru", "BOL": "Bolivia",
        "PAR": "Paraguay", "URU": "Uruguay", "USA": "Ee.uu", "MEX": "Mexico",
        "ESP": "España", "FRA": "Francia", "ITA": "Italia", "RFA": "Alemania"
    };
    if (!codigo || codigo === 'N/A' || codigo === '') return 'N/A';
    return paisesComunes[codigo.toUpperCase()] || codigo;
}

/**
 * Cargar datos de serie temporal para los gráficos
 * @param {Object} serie - Objeto con información de la serie seleccionada
 * @param {string} serie.dep - Código de dependencia
 * @param {string} serie.tipoFlujo - Tipo de flujo (E o S)
 * @param {string} serie.nacionalidad - Código de nacionalidad
 * @param {string} serie.etareo - Grupo etareo
 * @param {string} serie.sexo - Sexo (M o F)
 */
function loadSerieTemporalChart(serie, detalleCompleto) {
    console.log('📊 [GRAFICOS] Cargando datos para serie:', serie);
    
    // Validar que la serie tenga los datos necesarios
    if (!serie || !serie.dep) {
        console.error('❌ [GRAFICOS] Serie inválida:', serie);
        return;
    }
    
    // Calcular fechas de los últimos 30 días desde ayer
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1); // Ayer
    ayer.setHours(0, 0, 0, 0);
    const fechaDesde = new Date(ayer);
    fechaDesde.setDate(fechaDesde.getDate() - 29); // 30 días incluyendo ayer
    
    const fechaDesdeStr = fechaDesde.toISOString().split('T')[0];
    const fechaHastaStr = ayer.toISOString().split('T')[0];
    
    // Extraer información de la serie
    const sIdDependencia = String(serie.dep || '');
    const sTipo = String(serie.tipoFlujo || serie.sTipo || '');
    const sNacionalidad = String(serie.nacionalidad || serie.sIdPaisNacionalidad || '');
    const sEtareo = String(serie.etareo || '');
    const sSexo = String(serie.sexo || serie.sSexo || '');
    
    // Construir el valor de serie completo (formato: S66BRAMEM)
    const valorSerie = `${sTipo}${sIdDependencia}${sNacionalidad}${sEtareo}${sSexo}`;
    
    console.log('🔍 [GRAFICOS] Parámetros de consulta:', {
        dependencia: sIdDependencia,
        tipo: sTipo,
        nacionalidad: sNacionalidad,
        etareo: sEtareo,
        sexo: sSexo,
        serieCompleta: valorSerie,
        fechaDesde: fechaDesdeStr,
        fechaHasta: fechaHastaStr
    });
    
    // Información de la serie para pasar a las funciones de renderizado
    const infoSerie = {
        dependencia: sIdDependencia,
        tipo: sTipo,
        nacionalidad: sNacionalidad,
        etareo: sEtareo,
        sexo: sSexo,
        serieCompleta: valorSerie,
        objetoOriginal: serie
    };
    
    // Obtener datos con outliers para el PRIMER gráfico
    fetch(`/api/datos-mapa/?dependencia=${sIdDependencia}&fecha_desde=${fechaDesdeStr}&fecha_hasta=${fechaHastaStr}`)
        .then(response => response.json())
        .then(data => {
            const dependencia = data.dependencias?.find(dep => 
                dep.sIdDependencia === sIdDependencia || dep.codigo === sIdDependencia
            );
            
            if (!dependencia?.alertas?.detalle) {
                console.warn('⚠️ [GRAFICOS] No se encontraron datos con outliers');
                const ayer = new Date();
                ayer.setDate(ayer.getDate() - 1);
                ayer.setHours(0, 0, 0, 0);
                renderizarGraficosConDatos([], [], fechaDesde, ayer, serie, infoSerie);
                return;
            }
            
            // Filtrar datos de la serie específica usando campos individuales
            const datosConOutliers = dependencia.alertas.detalle.filter(a => {
                return String(a.sIdDependencia || '') === sIdDependencia &&
                       String(a.sTipo || '') === sTipo &&
                       String(a.sIdPaisNacionalidad || '') === sNacionalidad &&
                       String(a.etareo || '') === sEtareo &&
                       String(a.sSexo || '') === sSexo;
            });
            
            console.log('✅ [GRAFICOS] Datos con outliers encontrados:', datosConOutliers.length);
            
            // Obtener TODOS los registros (sin filtrar outliers) para el SEGUNDO gráfico
            fetch(`/api/registros-serie/?dependencia=${sIdDependencia}&serie=${valorSerie}&fecha_desde=${fechaDesdeStr}&fecha_hasta=${fechaHastaStr}`)
                .then(response => {
                    if (!response.ok) {
                        return response.text().then(text => {
                            console.error('❌ [GRAFICOS] Error HTTP:', response.status);
                            console.error('❌ [GRAFICOS] Respuesta:', text.substring(0, 200));
                            throw new Error(`HTTP ${response.status}`);
                        });
                    }
                    return response.json();
                })
                .then(dataRegistros => {
                    if (dataRegistros.error) {
                        console.error('❌ [GRAFICOS] Error en respuesta:', dataRegistros.error);
                        const ayer = new Date();
                        ayer.setDate(ayer.getDate() - 1);
                        ayer.setHours(0, 0, 0, 0);
                        renderizarGraficosConDatos(datosConOutliers, [], fechaDesde, ayer, serie, infoSerie);
                        return;
                    }
                    
                    const todosLosRegistros = dataRegistros.registros || [];
                    console.log('✅ [GRAFICOS] Todos los registros recibidos:', todosLosRegistros.length);
                    
                    if (todosLosRegistros.length > 0) {
                        console.log('📋 [GRAFICOS] Muestra de registros:', todosLosRegistros.slice(0, 10).map(r => ({
                            fecha: r.dFechaControl,
                            registros: r.registros,
                            tipo: typeof r.registros,
                            serie: r.serie || 'N/A'
                        })));
                        console.log('📋 [GRAFICOS] Serie consultada:', valorSerie);
                        console.log('📋 [GRAFICOS] Fechas de consulta:', { desde: fechaDesdeStr, hasta: fechaHastaStr });
                    } else {
                        console.warn('⚠️ [GRAFICOS] No se recibieron registros del endpoint. Verificar:');
                        console.warn('  - Serie consultada:', valorSerie);
                        console.warn('  - Dependencia:', sIdDependencia);
                        console.warn('  - Fechas:', { desde: fechaDesdeStr, hasta: fechaHastaStr });
                        console.warn('  - Respuesta completa:', dataRegistros);
                    }
                    
                    const ayer = new Date();
                    ayer.setDate(ayer.getDate() - 1);
                    ayer.setHours(0, 0, 0, 0);
                    renderizarGraficosConDatos(datosConOutliers, todosLosRegistros, fechaDesde, ayer, serie, infoSerie);
                })
                .catch(error => {
                    console.error('❌ [GRAFICOS] Error al cargar registros:', error);
                    renderizarGraficosConDatos(datosConOutliers, [], fechaDesde, hoy, serie, infoSerie);
                });
        })
        .catch(error => {
            console.error('❌ [GRAFICOS] Error al cargar datos:', error);
            const ayer = new Date();
            ayer.setDate(ayer.getDate() - 1);
            ayer.setHours(0, 0, 0, 0);
            renderizarGraficosConDatos([], [], fechaDesde, ayer, serie, infoSerie);
        });
}

/**
 * Procesar y renderizar ambos gráficos
 * @param {Array} datosConOutliers - Datos que tienen outliers
 * @param {Array} todosLosRegistros - Todos los registros sin filtrar
 * @param {Date} fechaDesde - Fecha de inicio
 * @param {Date} hoy - Fecha de hoy
 * @param {Object} serie - Objeto serie original
 * @param {Object} infoSerie - Información procesada de la serie
 */
function renderizarGraficosConDatos(datosConOutliers, todosLosRegistros, fechaDesde, ayer, serie, infoSerie) {
    console.log('📊 [GRAFICOS] Procesando datos:', {
        conOutliers: datosConOutliers.length,
        todosRegistros: todosLosRegistros.length
    });
    
    // Generar array de fechas de los últimos 30 días desde ayer (orden cronológico: más antiguo a más reciente)
    const fechas = [];
    for (let i = 0; i < 30; i++) {
        const fecha = new Date(fechaDesde);
        fecha.setDate(fecha.getDate() + i);
        fechas.push(fecha.toISOString().split('T')[0]); // YYYY-MM-DD
    }
    
    // Crear mapas de datos por fecha
    const datosPorFechaOutliers = {};
    datosConOutliers.forEach(dato => {
        if (dato.dFechaControl) {
            const fechaStr = normalizarFecha(dato.dFechaControl);
            if (fechaStr) {
                if (!datosPorFechaOutliers[fechaStr]) {
                    datosPorFechaOutliers[fechaStr] = [];
                }
                datosPorFechaOutliers[fechaStr].push(dato);
            }
        }
    });
    
    const datosPorFechaTodos = {};
    todosLosRegistros.forEach((registro, idx) => {
        if (registro.dFechaControl) {
            const fechaStr = normalizarFecha(registro.dFechaControl);
            if (fechaStr) {
                if (!datosPorFechaTodos[fechaStr]) {
                    datosPorFechaTodos[fechaStr] = [];
                }
                datosPorFechaTodos[fechaStr].push(registro);
            } else {
                if (idx < 5) {
                    console.warn('⚠️ [GRAFICOS] No se pudo normalizar fecha:', registro.dFechaControl, 'tipo:', typeof registro.dFechaControl);
                }
            }
        } else {
            if (idx < 5) {
                console.warn('⚠️ [GRAFICOS] Registro sin dFechaControl:', registro);
            }
        }
    });
    
    console.log('📊 [GRAFICOS] Mapas creados:', {
        fechasConOutliers: Object.keys(datosPorFechaOutliers).length,
        fechasConTodos: Object.keys(datosPorFechaTodos).length,
        muestraFechasConTodos: Object.keys(datosPorFechaTodos).slice(0, 10),
        totalRegistros: todosLosRegistros.length
    });
    
    // Log detallado de los primeros registros mapeados
    if (Object.keys(datosPorFechaTodos).length > 0) {
        const primerasFechas = Object.keys(datosPorFechaTodos).slice(0, 5);
        console.log('📋 [GRAFICOS] Muestra de datos mapeados por fecha:', primerasFechas.map(fecha => ({
            fecha,
            registros: datosPorFechaTodos[fecha].map(r => ({
                registros: r.registros,
                tipo: typeof r.registros
            }))
        })));
    }
    
    // Preparar datos para PRIMER gráfico (con outliers)
    const datosPrimerGrafico = fechas.map(fechaStr => {
        const datosDia = datosPorFechaOutliers[fechaStr];
        if (datosDia && datosDia.length > 0) {
            const valor = datosDia[0].registros;
            return (valor !== null && valor !== undefined && !isNaN(valor)) ? Number(valor) : 0;
        }
        return 0;
    });
    
    // Preparar datos para SEGUNDO gráfico (todos los registros)
    const datosSegundoGrafico = fechas.map(fechaStr => {
        const datosDia = datosPorFechaTodos[fechaStr];
        if (datosDia && datosDia.length > 0) {
            const valor = datosDia[0].registros;
            if (valor !== null && valor !== undefined && !isNaN(valor)) {
                return Number(valor);
            }
        }
        return 0;
    });
    
    // Preparar outliers para el primer gráfico
    const outliers = fechas.map(fechaStr => {
        const datosDia = datosPorFechaOutliers[fechaStr];
        if (datosDia && datosDia.some(d => (d.outliers_arima || 0) > 0)) {
            return datosDia[0].registros || 0;
        }
        return null;
    });
    
    // Filtrar datos de últimos 7 días para la tabla (desde ayer hacia atrás)
    const ayerTabla = new Date();
    ayerTabla.setDate(ayerTabla.getDate() - 1); // Ayer
    ayerTabla.setHours(23, 59, 59, 999);
    const fechaHastaTabla = new Date(ayerTabla);
    const fechaDesdeTabla = new Date(ayerTabla);
    fechaDesdeTabla.setDate(fechaDesdeTabla.getDate() - 6); // 7 días hacia atrás desde ayer
    fechaDesdeTabla.setHours(0, 0, 0, 0);
    
    const datosUltimos7Dias = datosConOutliers.filter(a => {
        if (!a.dFechaControl) return false;
        const fechaAlerta = new Date(a.dFechaControl);
        fechaAlerta.setHours(0, 0, 0, 0);
        return fechaAlerta >= fechaDesdeTabla && fechaAlerta <= fechaHastaTabla;
    });
    
    console.log('📊 [GRAFICOS] Datos preparados:', {
        primerGrafico: datosPrimerGrafico.filter(r => r > 0).length + ' días con datos',
        segundoGrafico: datosSegundoGrafico.filter(r => r > 0).length + ' días con datos',
        sumaSegundo: datosSegundoGrafico.reduce((sum, r) => sum + r, 0),
        maxSegundo: Math.max(...datosSegundoGrafico, 0),
        muestraSegundoGrafico: datosSegundoGrafico.slice(0, 10),
        muestraFechas: fechas.slice(0, 10),
        totalRegistrosRecibidos: todosLosRegistros.length,
        totalFechasConDatos: Object.keys(datosPorFechaTodos).length
    });
    
    // Mostrar información de la serie
    mostrarInfoSerie(serie, infoSerie);
    
    // Mostrar sección del gráfico
    const chartSection = document.getElementById('alertDetailChartSection');
    if (chartSection) {
        chartSection.style.display = 'block';
        chartSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    
    // Renderizar gráfico combinado (barras con anomalías + línea de registros totales)
    // Calcular el índice del inicio de los últimos 7 días (para el área sombreada)
    const indiceInicio7Dias = fechas.length - 7; // Los últimos 7 días
    
    renderGraficoSerieTemporal(fechas, datosPrimerGrafico, outliers, datosSegundoGrafico, indiceInicio7Dias);
    // Ya no se renderiza el segundo gráfico por separado - está combinado
    // renderGraficoRegistros(fechas, datosSegundoGrafico);
    // renderSerieTable(datosUltimos7Dias); // Tabla eliminada
}

/**
 * Normalizar fecha a formato YYYY-MM-DD
 * Evita problemas de timezone usando solo la parte de fecha sin conversión UTC
 */
function normalizarFecha(fecha) {
    if (!fecha) return null;
    
    try {
        if (typeof fecha === 'string') {
            // Si ya es formato YYYY-MM-DD, retornarlo directamente
            const fechaStr = fecha.split('T')[0];
            if (fechaStr.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(fechaStr)) {
                return fechaStr;
            }
            // Si tiene formato de fecha, extraer solo la parte de fecha
            const match = fecha.match(/^(\d{4}-\d{2}-\d{2})/);
            if (match) {
                return match[1];
            }
            // Si es otra cadena, intentar parsear como fecha local (no UTC)
            const fechaObj = new Date(fecha);
            if (!isNaN(fechaObj.getTime())) {
                // Usar métodos locales en lugar de toISOString() para evitar problemas de timezone
                const año = fechaObj.getFullYear();
                const mes = String(fechaObj.getMonth() + 1).padStart(2, '0');
                const dia = String(fechaObj.getDate()).padStart(2, '0');
                return `${año}-${mes}-${dia}`;
            }
        } else {
            // Si es un objeto Date, usar métodos locales
            const fechaObj = new Date(fecha);
            if (!isNaN(fechaObj.getTime())) {
                const año = fechaObj.getFullYear();
                const mes = String(fechaObj.getMonth() + 1).padStart(2, '0');
                const dia = String(fechaObj.getDate()).padStart(2, '0');
                return `${año}-${mes}-${dia}`;
            }
        }
    } catch (error) {
        console.warn('⚠️ [GRAFICOS] Error normalizando fecha:', fecha, error);
    }
    
    return null;
}

/**
 * Mostrar información de la serie en el panel
 */
function mostrarInfoSerie(serie, infoSerie) {
    const chartInfoText = document.getElementById('chartInfoText');
    if (chartInfoText) {
        const fechasArray = Array.from(serie.fechas || []).sort();
        const fechaMin = fechasArray[0] || 'N/A';
        const fechaMax = fechasArray[fechasArray.length - 1] || 'N/A';
        const fechasStr = fechaMin === fechaMax ? fechaMin : `Del ${fechaMin} al ${fechaMax}`;
        
        const tipoFlujo = infoSerie?.tipo || serie.tipoFlujo || 'N/A';
        const nacionalidad = infoSerie?.nacionalidad || serie.nacionalidad || 'N/A';
        const etareo = infoSerie?.etareo || serie.etareo || 'N/A';
        const sexo = infoSerie?.sexo || serie.sexo || 'N/A';
        
        chartInfoText.innerHTML = `
            Tipo: "${tipoFlujo}", 
            Nacionalidad: "${nacionalidad}", 
            Grupo Etareo: "${etareo}", 
            Sexo: "${sexo}", 
            Total Registros: "${serie.registros || 0}", 
            Total Anomalias: "${serie.anomalias || 0}", 
            Fechas: "${fechasStr}"
        `;
    }
}

/**
 * Renderizar gráfico combinado: Serie temporal con outliers (barras) + Cantidad de Registros (línea)
 * @param {Array} fechas - Array de fechas
 * @param {Array} registros - Array de registros
 * @param {Array} outliers - Array de outliers
 * @param {Array} registrosTotales - Array de registros totales (opcional)
 * @param {number} indiceInicio7Dias - Índice donde comienzan los últimos 7 días (opcional)
 */
function renderGraficoSerieTemporal(fechas, registros, outliers, registrosTotales = null, indiceInicio7Dias = null) {
    const canvas = document.getElementById('alertDetailChart');
    if (!canvas) {
        console.error('❌ [GRAFICOS] No se encontró el canvas para el primer gráfico');
        return;
    }
    
    const ctx = canvas.getContext('2d');
    
    // Destruir gráfico anterior si existe
    if (alertDetailChart) {
        alertDetailChart.destroy();
    }
    
    // Convertir fechas a formato legible
    // Usar parseo directo de YYYY-MM-DD para evitar problemas de timezone
    const fechasFormateadas = fechas.map(fecha => {
        // Parsear directamente desde formato YYYY-MM-DD sin usar Date para evitar timezone issues
        const partes = fecha.split('-');
        if (partes.length === 3) {
            const año = parseInt(partes[0], 10);
            const mes = parseInt(partes[1], 10) - 1; // Mes es 0-indexed en Date
            const dia = parseInt(partes[2], 10);
            const d = new Date(año, mes, dia);
            const diaFormato = d.getDate();
            const mesFormato = d.toLocaleDateString('es-PE', { month: 'short' });
            return `${diaFormato}-${mesFormato}`;
        }
        // Fallback al método anterior si el formato no es el esperado
        const d = new Date(fecha);
        const dia = d.getDate();
        const mes = d.toLocaleDateString('es-PE', { month: 'short' });
        return `${dia}-${mes}`;
    });
    
    // Preparar datos para barras blancas (todos los días) y barras rojas tenues (solo días con outliers)
    const barrasBlancas = registrosTotales && registrosTotales.length > 0 
        ? registrosTotales.map((total, index) => {
            // Si hay outlier en este día, no mostrar barra blanca (se mostrará la roja tenue)
            return (outliers[index] !== null && outliers[index] !== undefined && outliers[index] > 0) ? null : total;
        })
        : registros.map((reg, index) => {
            return (outliers[index] !== null && outliers[index] !== undefined && outliers[index] > 0) ? null : reg;
        });
    
    const barrasRojasTenues = registros.map((reg, index) => {
        // Solo mostrar barra roja tenue si hay outlier
        return (outliers[index] !== null && outliers[index] !== undefined && outliers[index] > 0) ? reg : null;
    });
    
    // Preparar datasets para el gráfico combinado
    const datasets = [
        {
            label: 'Registros sin Anomalías',
            data: barrasBlancas,
            backgroundColor: '#ffffff', // Barras blancas
            borderColor: '#999999', // Borde gris como los círculos blancos de la tabla
            borderWidth: 1,
            yAxisID: 'y',
            minBarLength: 0,
            order: 3 // Dibujar primero (detrás)
        },
        {
            label: 'Registros con Anomalías',
            data: barrasRojasTenues,
            backgroundColor: '#ff8a80', // Rojo más fuerte que el tenue pero menos que el punto
            borderColor: '#ff8a80',
            borderWidth: 1,
            yAxisID: 'y',
            minBarLength: 0,
            order: 2 // Dibujar después de las blancas
        },
        {
            label: 'Outliers detectados',
            data: outliers.map(outlier => {
                return (outlier === null || outlier === undefined || outlier === 0) ? null : outlier;
            }),
            type: 'line',
            backgroundColor: '#EF4444', // Rojo intenso para el punto
            borderColor: '#EF4444',
            pointRadius: 6,
            pointHoverRadius: 8,
            pointBackgroundColor: '#EF4444', // Rojo intenso como los círculos de la tabla
            pointBorderColor: '#EF4444',
            yAxisID: 'y',
            showLine: false,
            spanGaps: false,
            order: 1 // Dibujar encima de las barras
        }
    ];
    
    // Agregar línea de registros totales si está disponible
    if (registrosTotales && registrosTotales.length > 0) {
        datasets.push({
            label: 'Cantidad de Registros',
            data: registrosTotales,
            type: 'line',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            borderColor: 'rgba(59, 130, 246, 1)',
            borderWidth: 2,
            fill: false,
            tension: 0.4,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: 'rgba(59, 130, 246, 1)',
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            yAxisID: 'y',
            order: 0 // Dibujar encima de todo
        });
    }
    
    // Plugin personalizado para resaltar los últimos 7 días
    const pluginArea7Dias = {
        id: 'area7Dias',
        afterDraw: (chart) => {
            if (indiceInicio7Dias === null || indiceInicio7Dias < 0) return;
            
            const ctx = chart.ctx;
            const chartArea = chart.chartArea;
            const meta = chart.getDatasetMeta(0);
            
            if (!meta || !meta.data || meta.data.length === 0) return;
            
            // Calcular las posiciones X de inicio y fin de los últimos 7 días
            const primerDia7Dias = meta.data[indiceInicio7Dias];
            const ultimoDia = meta.data[meta.data.length - 1];
            
            if (!primerDia7Dias || !ultimoDia) return;
            
            const xInicio = primerDia7Dias.x - (primerDia7Dias.width / 2);
            const xFin = ultimoDia.x + (ultimoDia.width / 2);
            
            // Dibujar rectángulo de fondo
            ctx.save();
            ctx.fillStyle = 'rgba(255, 193, 7, 0.15)'; // Amarillo claro semitransparente
            ctx.fillRect(xInicio, chartArea.top, xFin - xInicio, chartArea.bottom - chartArea.top);
            
            // Borde opcional
            ctx.strokeStyle = 'rgba(255, 193, 7, 0.3)';
            ctx.lineWidth = 1;
            ctx.strokeRect(xInicio, chartArea.top, xFin - xInicio, chartArea.bottom - chartArea.top);
            ctx.restore();
        }
    };
    
    // Plugin personalizado para mostrar etiquetas de datos sobre las barras
    const pluginEtiquetasBarras = {
        id: 'etiquetasBarras',
        afterDatasetsDraw: (chart) => {
            const ctx = chart.ctx;
            const datasets = chart.data.datasets;
            
            // Solo mostrar etiquetas en las barras (no en las líneas)
            datasets.forEach((dataset, datasetIndex) => {
                if (dataset.type === 'line') return; // Saltar líneas
                
                const meta = chart.getDatasetMeta(datasetIndex);
                if (!meta || !meta.data) return;
                
                meta.data.forEach((bar, index) => {
                    const value = dataset.data[index];
                    
                    // Solo mostrar si hay un valor válido
                    if (value === null || value === undefined || value === 0) return;
                    
                    const x = bar.x;
                    const y = bar.y;
                    
                    // Posicionar el texto justo arriba de la barra
                    ctx.save();
                    ctx.fillStyle = '#e0e0e0'; // Color del texto
                    ctx.font = 'bold 11px Arial';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'bottom';
                    
                    // Dibujar el número
                    ctx.fillText(value.toString(), x, y - 5);
                    ctx.restore();
                });
            });
        }
    };
    
    alertDetailChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: fechasFormateadas,
            datasets: datasets
        },
        plugins: [pluginArea7Dias, pluginEtiquetasBarras],
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        color: '#e0e0e0',
                        usePointStyle: true,
                        padding: 15,
                        font: { size: 12 },
                        filter: function(legendItem, chartData) {
                            // Ocultar solo la leyenda de "Outliers detectados" pero mantener el punto en el gráfico
                            return legendItem.text !== 'Outliers detectados';
                        }
                    }
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#fff',
                    bodyColor: '#e0e0e0',
                    borderColor: '#007bff',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) {
                                label += ': ';
                            }
                            if (context.parsed.y !== null) {
                                label += context.parsed.y;
                            } else {
                                label += 'Sin datos';
                            }
                            return label;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'category',
                    title: {
                        display: true,
                        text: 'Fecha',
                        color: '#e0e0e0',
                        font: { size: 12 }
                    },
                    ticks: {
                        color: '#e0e0e0',
                        maxRotation: 90,
                        minRotation: 90,
                        autoSkip: false,
                        maxTicksLimit: 30,
                        callback: function(value, index) {
                            return this.getLabelForValue(value);
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Cantidad de Registros',
                        color: '#e0e0e0',
                        font: { size: 12 }
                    },
                    beginAtZero: true,
                    ticks: {
                        color: '#e0e0e0',
                        stepSize: 1
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                }
            },
            interaction: {
                mode: 'index',
                intersect: false
            }
        }
    });
}

/**
 * Renderizar SEGUNDO gráfico: Cantidad de Registros - Últimos 30 días
 */
function renderGraficoRegistros(fechas, registros) {
    console.log('📊 [GRAFICOS] Renderizando segundo gráfico:', {
        totalFechas: fechas.length,
        registrosConValor: registros.filter(r => r > 0).length,
        sumaTotal: registros.reduce((sum, r) => sum + r, 0),
        maxValor: Math.max(...registros, 0),
        muestra: registros.slice(0, 10)
    });
    
    const canvas = document.getElementById('alertRegistrosChart');
    if (!canvas) {
        console.error('❌ [GRAFICOS] No se encontró el canvas para el segundo gráfico');
        return;
    }
    
    const ctx = canvas.getContext('2d');
    
    // Destruir gráfico anterior si existe
    if (alertRegistrosChart) {
        alertRegistrosChart.destroy();
    }
    
    // Convertir fechas a formato legible
    // Usar parseo directo de YYYY-MM-DD para evitar problemas de timezone
    const fechasFormateadas = fechas.map(fecha => {
        // Parsear directamente desde formato YYYY-MM-DD sin usar Date para evitar timezone issues
        const partes = fecha.split('-');
        if (partes.length === 3) {
            const año = parseInt(partes[0], 10);
            const mes = parseInt(partes[1], 10) - 1; // Mes es 0-indexed en Date
            const dia = parseInt(partes[2], 10);
            const d = new Date(año, mes, dia);
            const diaFormato = d.getDate();
            const mesFormato = d.toLocaleDateString('es-PE', { month: 'short' });
            return `${diaFormato}-${mesFormato}`;
        }
        // Fallback al método anterior si el formato no es el esperado
        const d = new Date(fecha);
        const dia = d.getDate();
        const mes = d.toLocaleDateString('es-PE', { month: 'short' });
        return `${dia}-${mes}`;
    });
    
    // Calcular máximo valor para el eje Y
    const maxValor = Math.max(...registros, 0);
    const maxY = maxValor > 0 ? Math.ceil(maxValor * 1.1) : 10;
    
    console.log('📊 [GRAFICOS] Configurando segundo gráfico:', {
        maxValor,
        maxY,
        datosConValor: registros.filter(r => r > 0).length
    });
    
    alertRegistrosChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: fechasFormateadas,
            datasets: [
                {
                    label: 'Cantidad de Registros',
                    data: registros,
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderColor: 'rgba(59, 130, 246, 1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: 'rgba(59, 130, 246, 1)',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    yAxisID: 'y'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        color: '#e0e0e0',
                        usePointStyle: true,
                        padding: 15,
                        font: { size: 12 }
                    }
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#fff',
                    bodyColor: '#e0e0e0',
                    borderColor: '#3b82f6',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            return `Registros: ${context.parsed.y}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'category',
                    title: {
                        display: true,
                        text: 'Fecha',
                        color: '#e0e0e0',
                        font: { size: 12 }
                    },
                    ticks: {
                        color: '#e0e0e0',
                        maxRotation: 90,
                        minRotation: 90,
                        autoSkip: false,
                        maxTicksLimit: 30,
                        callback: function(value, index) {
                            return this.getLabelForValue(value);
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Cantidad de Registros',
                        color: '#e0e0e0',
                        font: { size: 12 }
                    },
                    beginAtZero: true,
                    min: 0,
                    max: maxY > 0 ? maxY : undefined,
                    ticks: {
                        color: '#e0e0e0',
                        stepSize: maxY > 10 ? Math.ceil(maxY / 10) : 1,
                        precision: 0
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                }
            },
            interaction: {
                mode: 'index',
                intersect: false
            }
        }
    });
}

/**
 * Renderizar tabla de los últimos 7 días de la serie
 */
function renderSerieTable(datosUltimos7Dias) {
    const tableBody = document.getElementById('alertSerieTableBody');
    if (!tableBody) {
        console.warn('⚠️ [GRAFICOS] No se encontró el contenedor de la tabla de serie');
        return;
    }
    
    if (!datosUltimos7Dias || datosUltimos7Dias.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px; color: #999;">No hay datos para los últimos 7 días</td></tr>';
        return;
    }
    
    // Generar filas para cada día
    tableBody.innerHTML = datosUltimos7Dias.map(dato => {
        const fecha = dato.dFechaControl || 'N/A';
        const registros = dato.registros || 0;
        const anomalias = dato.outliers_arima || dato.outlier || dato.desviaciones || 0;
        const tieneAnomalia = anomalias > 0;
        
        let nivelClass = '';
        let estado = '';
        if (anomalias >= 3) {
            nivelClass = 'alert-nivel-4';
            estado = 'Alto';
        } else if (anomalias >= 1) {
            nivelClass = 'alert-nivel-3';
            estado = 'Medio';
        } else {
            nivelClass = 'alert-nivel-1';
            estado = 'Bajo';
        }
        
        return `
            <tr class="${nivelClass}">
                <td>${fecha}</td>
                <td>${registros}</td>
                <td>${anomalias}</td>
                <td>${estado}</td>
            </tr>
        `;
    }).join('');
}
