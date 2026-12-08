from django.urls import path
from . import views

app_name = 'core'

urlpatterns = [
    path('', views.dashboard_principal, name='dashboard_principal'),
    path('login/', views.login_view, name='login'),
    path('logout/', views.logout_view, name='logout'),
    path('api/datos-mapa/', views.obtener_datos_mapa, name='obtener_datos_mapa'),
    path('api/alertas/', views.obtener_alertas_api, name='obtener_alertas_api'),
    path('api/geojson/departamentos/', views.servir_departamentos_geojson, name='departamentos_geojson'),
    path('api/enviar-correo/', views.enviar_correo_alertas, name='enviar_correo_alertas'),
    path('formulario-fase2/', views.formulario_fase2, name='formulario_fase2'),
    path('formulario-fase2/<str:codigo_puesto>/', views.formulario_fase2, name='formulario_fase2_puesto'),
    path('formulario-fase2-exito/<int:formulario_id>/', views.formulario_fase2_exito, name='formulario_fase2_exito'),
    path('seguimiento-anomalias/', views.vista_administrador, name='seguimiento_anomalias'),
    path('seguimiento/<int:seguimiento_id>/formulario/', views.formulario_fase2_desde_seguimiento, name='formulario_fase2_desde_seguimiento'),
    path('reporte-anomalias/', views.seguimiento_anomalias, name='reporte_anomalias'),
    path('acceso-denegado/', views.acceso_denegado, name='acceso_denegado'),
    path('api/cambiar-contraseña/', views.cambiar_contraseña, name='cambiar_contraseña'),
    path('api/registros-serie/', views.obtener_registros_serie, name='obtener_registros_serie'),
]
