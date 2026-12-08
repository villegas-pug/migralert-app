from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.models import User
from django.utils.html import format_html
from .models import (
    Dependencia,
    Area,
    PuestoControl,
    UsuarioInstitucional,
    FormularioFase2
)

@admin.register(Dependencia)
class DependenciaAdmin(admin.ModelAdmin):
    list_display = ['codigo', 'nombre', 'ciudad', 'estado', 'activa', 'fecha_creacion']
    list_filter = ['activa', 'estado', 'ciudad', 'fecha_creacion']
    search_fields = ['codigo', 'nombre', 'ciudad', 'estado']
    readonly_fields = ['fecha_creacion', 'fecha_actualizacion']
    fieldsets = (
        ('Información Básica', {
            'fields': ('codigo', 'nombre', 'activa')
        }),
        ('Ubicación', {
            'fields': ('direccion', 'ciudad', 'estado', 'codigo_postal')
        }),
        ('Contacto', {
            'fields': ('telefono', 'email')
        }),
        ('Fechas', {
            'fields': ('fecha_creacion', 'fecha_actualizacion'),
            'classes': ('collapse',)
        }),
    )


@admin.register(Area)
class AreaAdmin(admin.ModelAdmin):
    list_display = ['codigo', 'nombre', 'dependencia', 'responsable', 'activa', 'fecha_creacion']
    list_filter = ['activa', 'dependencia', 'fecha_creacion']
    search_fields = ['codigo', 'nombre', 'responsable', 'dependencia__nombre']
    readonly_fields = ['fecha_creacion', 'fecha_actualizacion']
    fieldsets = (
        ('Información Básica', {
            'fields': ('codigo', 'nombre', 'dependencia', 'activa')
        }),
        ('Detalles', {
            'fields': ('descripcion', 'responsable')
        }),
        ('Fechas', {
            'fields': ('fecha_creacion', 'fecha_actualizacion'),
            'classes': ('collapse',)
        }),
    )


@admin.register(PuestoControl)
class PuestoControlAdmin(admin.ModelAdmin):
    list_display = ['codigo', 'nombre', 'area', 'tipo_puesto', 'nivel_jerarquico', 'activo', 'fecha_creacion']
    list_filter = ['activo', 'tipo_puesto', 'nivel_jerarquico', 'area__dependencia', 'fecha_creacion']
    search_fields = ['codigo', 'nombre', 'area__nombre', 'area__dependencia__nombre']
    readonly_fields = ['fecha_creacion', 'fecha_actualizacion']
    fieldsets = (
        ('Información Básica', {
            'fields': ('codigo', 'nombre', 'area', 'activo')
        }),
        ('Clasificación', {
            'fields': ('tipo_puesto', 'nivel_jerarquico')
        }),
        ('Detalles', {
            'fields': ('descripcion',)
        }),
        ('Fechas', {
            'fields': ('fecha_creacion', 'fecha_actualizacion'),
            'classes': ('collapse',)
        }),
    )


@admin.register(UsuarioInstitucional)
class UsuarioInstitucionalAdmin(UserAdmin):
    list_display = ['numero_empleado', 'get_full_name', 'email', 'puesto_control', 'activo', 'fecha_ingreso']
    list_filter = ['activo', 'is_staff', 'is_superuser', 'puesto_control__area__dependencia', 'fecha_ingreso']
    search_fields = ['numero_empleado', 'first_name', 'last_name', 'email', 'username']
    readonly_fields = ['fecha_ultimo_acceso', 'date_joined', 'last_login', 'fecha_ingreso']
    ordering = ['last_name', 'first_name']
    
    fieldsets = (
        ('Información Personal', {
            'fields': ('first_name', 'last_name', 'email', 'fecha_nacimiento')
        }),
        ('Información Institucional', {
            'fields': ('numero_empleado', 'puesto_control', 'fecha_ingreso')
        }),
        ('Contacto', {
            'fields': ('telefono_institucional', 'extension')
        }),
        ('Autenticación', {
            'fields': ('username', 'password')
        }),
        ('Permisos', {
            'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions'),
            'classes': ('collapse',)
        }),
        ('Fechas Importantes', {
            'fields': ('last_login', 'date_joined', 'fecha_ultimo_acceso'),
            'classes': ('collapse',)
        }),
        ('Información Adicional', {
            'fields': ('notas',),
            'classes': ('collapse',)
        }),
    )
    
    add_fieldsets = (
        ('Información Personal', {
            'fields': ('first_name', 'last_name', 'email', 'fecha_nacimiento')
        }),
        ('Información Institucional', {
            'fields': ('puesto_control',),
            'description': 'Si deja el puesto de control en blanco, el usuario será Administrador/Superuser. Si asigna un puesto de control, será Inspector.'
        }),
        ('Contacto', {
            'fields': ('telefono_institucional', 'extension')
        }),
        ('Autenticación', {
            'fields': ('username', 'password1', 'password2')
        }),
        ('Permisos', {
            'fields': ('is_active', 'is_staff', 'is_superuser'),
            'classes': ('collapse',)
        }),
    )
    
    def get_full_name(self, obj):
        return obj.get_full_name()
    get_full_name.short_description = 'Nombre Completo'
    
    def save_model(self, request, obj, form, change):
        """
        Sobrescribe el método save para configurar permisos según el puesto_control
        """
        # Si el usuario no tiene puesto_control, es administrador/superuser
        if not obj.puesto_control:
            obj.is_superuser = True
            obj.is_staff = True
        # Si tiene puesto_control, es inspector (no superuser)
        else:
            obj.is_superuser = False
            # Mantener is_staff=True para que pueda acceder al admin si es necesario
            # pero no tendrá acceso a las vistas restringidas
        
        super().save_model(request, obj, form, change)


@admin.register(FormularioFase2)
class FormularioFase2Admin(admin.ModelAdmin):
    list_display = ('nombre_puesto', 'codigo_puesto', 'tipo_establecimiento', 'fecha_anomalia', 'usuario', 'fecha_creacion')
    list_filter = ('tipo_establecimiento', 'fecha_anomalia', 'fecha_creacion')
    search_fields = ('nombre_puesto', 'codigo_puesto', 'acciones_operativas')
    readonly_fields = ('fecha_creacion', 'fecha_actualizacion')
    fieldsets = (
        ('Información del Puesto', {
            'fields': ('codigo_puesto', 'nombre_puesto', 'tipo_establecimiento', 'fecha_anomalia')
        }),
        ('Acciones Operativas', {
            'fields': ('acciones_operativas',)
        }),
        ('Información PCM', {
            'fields': ('eventos_justificacion', 'cantidad_derivados_secundarios', 
                      'cantidad_inadmitidos', 'cantidad_alertas_migratorias'),
            'classes': ('collapse',)
        }),
        ('Información JZ', {
            'fields': ('eventos_pais_limitrofe',),
            'classes': ('collapse',)
        }),
        ('Metadatos', {
            'fields': ('usuario', 'notas_adicionales', 'fecha_creacion', 'fecha_actualizacion')
        }),
    )
