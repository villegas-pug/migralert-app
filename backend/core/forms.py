"""
Formularios para la aplicación de Alertas
"""

from datetime import date
from django import forms
from .models import FormularioFase2
from .tablas_referencia import TABLA_DEPENDENCIAS


class FormularioFase2Form(forms.ModelForm):
    """
    Formulario para el Formulario Fase 2
    """
    
    class Meta:
        model = FormularioFase2
        fields = [
            'codigo_puesto',
            'nombre_puesto',
            'tipo_establecimiento',
            'fecha_anomalia',
            'acciones_operativas',
            'eventos_justificacion',
            'cantidad_derivados_secundarios',
            'cantidad_inadmitidos',
            'cantidad_alertas_migratorias',
            'eventos_pais_limitrofe',
            'notas_adicionales',
        ]
        widgets = {
            'codigo_puesto': forms.TextInput(attrs={
                'class': 'form-control',
                'readonly': True,
            }),
            'nombre_puesto': forms.TextInput(attrs={
                'class': 'form-control',
                'readonly': True,
            }),
            'tipo_establecimiento': forms.Select(attrs={
                'class': 'form-control',
                'readonly': True,
            }),
            'fecha_anomalia': forms.DateInput(attrs={
                'class': 'form-control',
                'type': 'date',
                'readonly': True,
            }),
            'acciones_operativas': forms.Textarea(attrs={
                'class': 'form-control',
                'rows': 5,
                'placeholder': 'Describa las acciones operativas realizadas y los resultados obtenidos...',
            }),
            'eventos_justificacion': forms.Textarea(attrs={
                'class': 'form-control',
                'rows': 4,
                'placeholder': 'Ej: Vuelos repatriados, expulsiones, órdenes de salida, etc.',
            }),
            'cantidad_derivados_secundarios': forms.NumberInput(attrs={
                'class': 'form-control',
                'min': 0,
                'value': 0,
            }),
            'cantidad_inadmitidos': forms.NumberInput(attrs={
                'class': 'form-control',
                'min': 0,
                'value': 0,
            }),
            'cantidad_alertas_migratorias': forms.NumberInput(attrs={
                'class': 'form-control',
                'min': 0,
                'value': 0,
            }),
            'eventos_pais_limitrofe': forms.Textarea(attrs={
                'class': 'form-control',
                'rows': 4,
                'placeholder': 'Describa eventos relevantes en el país limítrofe...',
            }),
            'notas_adicionales': forms.Textarea(attrs={
                'class': 'form-control',
                'rows': 3,
                'placeholder': 'Información adicional relevante...',
            }),
        }
        labels = {
            'codigo_puesto': 'Código del Puesto',
            'nombre_puesto': 'Nombre del Puesto',
            'tipo_establecimiento': 'Tipo de Establecimiento',
            'fecha_anomalia': 'Fecha de Registro del Formulario',
            'acciones_operativas': 'Acciones Operativas Realizadas y Resultados',
            'eventos_justificacion': 'Eventos que Justifican la Anomalía',
            'cantidad_derivados_secundarios': 'Cantidad de Ciudadanos Derivados a Control Secundarios',
            'cantidad_inadmitidos': 'Cantidad de Ciudadanos Inadmitidos',
            'cantidad_alertas_migratorias': 'Cantidad de Ciudadanos con Alertas Migratorias',
            'eventos_pais_limitrofe': 'Eventos en País Limítrofe',
            'notas_adicionales': 'Notas Adicionales',
        }
    
    def __init__(self, *args, **kwargs):
        tipo_establecimiento = kwargs.pop('tipo_establecimiento', None)
        super().__init__(*args, **kwargs)
        
        # Ocultar campos según el tipo de establecimiento
        if tipo_establecimiento == 'PCM':
            # Mostrar campos de PCM, ocultar campos de JZ
            self.fields['eventos_pais_limitrofe'].widget = forms.HiddenInput()
        elif tipo_establecimiento == 'JZ':
            # Mostrar campos de JZ, ocultar campos de PCM
            self.fields['eventos_justificacion'].widget = forms.HiddenInput()
            self.fields['cantidad_derivados_secundarios'].widget = forms.HiddenInput()
            self.fields['cantidad_inadmitidos'].widget = forms.HiddenInput()
            self.fields['cantidad_alertas_migratorias'].widget = forms.HiddenInput()
        
        # Hacer campos requeridos según el tipo
        if tipo_establecimiento == 'PCM':
            self.fields['acciones_operativas'].required = True
            self.fields['eventos_justificacion'].required = False
            # Asegurar que los campos numéricos tengan valores por defecto
            self.fields['cantidad_derivados_secundarios'].required = False
            self.fields['cantidad_inadmitidos'].required = False
            self.fields['cantidad_alertas_migratorias'].required = False
        elif tipo_establecimiento == 'JZ':
            self.fields['acciones_operativas'].required = True
            self.fields['eventos_pais_limitrofe'].required = False
        
        # fecha_anomalia se establecerá automáticamente como fecha de registro
        # No es requerido y se excluirá de la validación (se establece en la vista)
        self.fields['fecha_anomalia'].required = False
        self.fields['fecha_anomalia'].widget.attrs['readonly'] = True
    
    def clean_fecha_anomalia(self):
        """
        Manejar fecha_anomalia cuando no se envía en POST (porque está readonly).
        Este método siempre devuelve un valor válido.
        """
        # Intentar obtener el valor de los datos POST
        fecha_str = None
        if self.data:
            fecha_str = self.data.get('fecha_anomalia')
        
        # Si no está en POST, usar initial
        if not fecha_str:
            fecha_obj = self.initial.get('fecha_anomalia')
            if fecha_obj:
                # Si es un objeto date, convertirlo a string y luego parsearlo
                if isinstance(fecha_obj, date):
                    fecha_str = fecha_obj.strftime('%Y-%m-%d')
                else:
                    fecha_str = str(fecha_obj)
        
        # Si aún no hay fecha, usar fecha actual
        if not fecha_str:
            return date.today()
        
        # Convertir string a date
        if isinstance(fecha_str, str):
            from datetime import datetime
            try:
                return datetime.strptime(fecha_str, '%Y-%m-%d').date()
            except (ValueError, TypeError):
                # Si el formato no es correcto, intentar otros formatos comunes
                try:
                    return datetime.strptime(fecha_str, '%d/%m/%Y').date()
                except (ValueError, TypeError):
                    return date.today()
        
        # Si ya es un objeto date, devolverlo
        if isinstance(fecha_str, date):
            return fecha_str
        
        # Fallback: fecha actual
        return date.today()

