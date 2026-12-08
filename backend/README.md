# 🗺️ Sistema de Alertas Migratorias - Dashboard Interactivo

Una aplicación web moderna y profesional para la gestión de alertas migratorias con mapa interactivo de Perú usando ArcGIS.

## ✨ Características Principales

- **🗺️ Mapa Interactivo**: Visualización completa de Perú con ArcGIS gratuito
- **📱 Diseño Responsivo**: Interfaz moderna y profesional con UX/UI optimizada
- **🎛️ Sidebar Deslizable**: Panel lateral con filtros avanzados
- **🔍 Filtros Dinámicos**: Filtrado por dependencia, estado y tipo de puesto
- **📊 Estadísticas en Tiempo Real**: Contadores actualizados dinámicamente
- **🎨 Interfaz Moderna**: Diseño con gradientes y animaciones suaves

## 🚀 Instalación y Configuración

### Requisitos Previos
- Python 3.8+
- PostgreSQL (configurado en settings.py)
- Virtual environment activado

### Pasos de Instalación

1. **Clonar y navegar al proyecto**
   ```bash
   cd Alertas
   ```

2. **Instalar dependencias**
   ```bash
   pip install django psycopg2-binary
   ```

3. **Configurar base de datos**
   - Asegúrate de que PostgreSQL esté ejecutándose
   - Crea la base de datos `alertas_migra_db`
   - Verifica las credenciales en `settings.py`

4. **Ejecutar migraciones**
   ```bash
   python manage.py migrate
   ```

5. **Crear datos de ejemplo**
   ```bash
   python manage.py crear_datos_ejemplo
   ```

6. **Crear superusuario (opcional)**
   ```bash
   python manage.py createsuperuser
   ```

7. **Ejecutar servidor**
   ```bash
   python manage.py runserver
   ```

8. **Acceder a la aplicación**
   - Dashboard: http://127.0.0.1:8000/
   - Admin: http://127.0.0.1:8000/admin/

## 👤 Credenciales de Acceso

Después de ejecutar `crear_datos_ejemplo`:

- **Administrador**: `admin` / `admin123`
- **Usuario de Prueba**: `test` / `test123`

## 🎯 Funcionalidades del Dashboard

### Mapa Interactivo
- **Vista completa de Perú** con ArcGIS
- **Marcadores dinámicos** para dependencias
- **Controles de zoom** y navegación
- **Vistas satelital y de terreno**
- **Información detallada** al hacer clic en marcadores

### Sidebar con Filtros
- **Filtro por Dependencia**: Selecciona dependencias específicas
- **Filtro por Estado**: Filtra por regiones del Perú
- **Filtro por Tipo de Puesto**: Administrativo, Operativo, Supervisor, etc.
- **Botones de acción**: Aplicar y limpiar filtros

### Estadísticas en Tiempo Real
- **Contador de dependencias** activas
- **Contador de áreas** por dependencia
- **Contador de puestos** de control

## 🏗️ Estructura del Proyecto

```
Alertas/
├── Alertas/                 # Configuración del proyecto Django
│   ├── settings.py         # Configuración principal
│   ├── urls.py             # URLs principales
│   └── ...
├── core/                   # Aplicación principal
│   ├── models.py          # Modelos de datos
│   ├── views.py           # Vistas y API endpoints
│   ├── urls.py            # URLs de la aplicación
│   ├── admin.py           # Configuración del admin
│   └── management/        # Comandos personalizados
├── templates/             # Templates HTML
│   └── core/
│       ├── base.html      # Template base
│       └── dashboard.html # Dashboard principal
├── static/                # Archivos estáticos
│   ├── css/
│   │   └── dashboard.css  # Estilos principales
│   ├── js/
│   │   └── dashboard.js   # JavaScript del dashboard
│   └── images/            # Imágenes
└── README.md              # Este archivo
```

## 🎨 Tecnologías Utilizadas

### Backend
- **Django 5.2**: Framework web
- **PostgreSQL**: Base de datos
- **Python 3.8+**: Lenguaje de programación

### Frontend
- **ArcGIS JavaScript API 4.28**: Mapas interactivos
- **Bootstrap 5.3**: Framework CSS
- **Font Awesome 6.4**: Iconografía
- **CSS3**: Estilos personalizados con gradientes
- **JavaScript ES6+**: Interactividad

### Características de Diseño
- **Diseño Responsivo**: Adaptable a móviles y tablets
- **Gradientes Modernos**: Efectos visuales atractivos
- **Animaciones Suaves**: Transiciones CSS
- **Sidebar Deslizable**: Panel lateral con efectos de deslizamiento
- **Loading States**: Indicadores de carga
- **Notificaciones**: Alertas y mensajes de estado

## 🔧 Configuración Avanzada

### Personalizar Coordenadas
Para agregar más ciudades al mapa, edita el diccionario `coordenadas_ciudades` en `core/views.py`:

```python
coordenadas_ciudades = {
    'NuevaCiudad': [-longitud, -latitud],
    # ...
}
```

### Agregar Nuevos Filtros
1. Modifica el template `base.html` para agregar nuevos campos
2. Actualiza la vista `obtener_datos_mapa` para manejar los filtros
3. Modifica el JavaScript en `dashboard.js` para procesar los filtros

### Personalizar Estilos
Los estilos principales están en `static/css/dashboard.css`. Puedes modificar:
- Colores del tema en las variables CSS
- Efectos de gradientes
- Animaciones y transiciones
- Diseño responsive

## 📱 Responsive Design

La aplicación está optimizada para:
- **Desktop**: Experiencia completa con sidebar fijo
- **Tablet**: Sidebar deslizable con controles táctiles
- **Mobile**: Interfaz compacta con navegación optimizada

## 🚀 Despliegue en Producción

### Configuraciones Recomendadas
1. **Cambiar DEBUG a False** en `settings.py`
2. **Configurar ALLOWED_HOSTS** con tu dominio
3. **Usar variables de entorno** para credenciales sensibles
4. **Configurar STATIC_ROOT** y servir archivos estáticos
5. **Usar un servidor WSGI** como Gunicorn
6. **Configurar un proxy reverso** con Nginx

### Variables de Entorno
```bash
export SECRET_KEY="tu-secret-key-seguro"
export DEBUG=False
export ALLOWED_HOSTS="tu-dominio.com"
export DATABASE_URL="postgresql://user:pass@host:port/db"
```

## 🤝 Contribución

Para contribuir al proyecto:
1. Fork el repositorio
2. Crea una rama para tu feature
3. Realiza tus cambios
4. Ejecuta las pruebas
5. Envía un pull request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Ver el archivo LICENSE para más detalles.

## 🆘 Soporte

Si tienes problemas o preguntas:
1. Revisa la documentación
2. Verifica los logs del servidor
3. Asegúrate de que PostgreSQL esté ejecutándose
4. Verifica que todas las dependencias estén instaladas

---

**¡Disfruta explorando el mapa de Perú con tu sistema de alertas migratorias! 🗺️✨**
