"""
Comando para debuggear por qué no se ven alertas en el mapa
"""
from django.core.management.base import BaseCommand
from django.db import connections
from core.alertas_service import obtener_alertas_por_dependencia_saftm_n3_n4
from core.dependencias_geo import obtener_info_dependencia_inei, obtener_coordenadas_dependencia


class Command(BaseCommand):
    help = 'Debug para verificar por qué no se ven alertas en el mapa'

    def handle(self, *args, **options):
        self.stdout.write('=' * 80)
        self.stdout.write('DEBUG: ALERTAS EN EL MAPA')
        self.stdout.write('=' * 80)
        
        try:
            # 1. Obtener alertas de n3 y n4
            self.stdout.write('\n1. Obteniendo alertas de n3 y n4...')
            alertas_por_dep = obtener_alertas_por_dependencia_saftm_n3_n4(
                nivel_min=1,
                nivel_max=None,
                incluir_n3=True,
                incluir_n4=True
            )
            
            self.stdout.write(f'   Total dependencias con alertas: {len(alertas_por_dep)}')
            
            if not alertas_por_dep:
                self.stdout.write(self.style.WARNING('   [ADVERTENCIA] No se encontraron alertas'))
                return
            
            # Mostrar primeras 10 dependencias
            self.stdout.write(f'\n   Primeras 10 dependencias con alertas:')
            for idx, (codigo, datos) in enumerate(list(alertas_por_dep.items())[:10], 1):
                self.stdout.write(f'   {idx}. Código: {codigo}')
                self.stdout.write(f'      Total alertas: {datos.get("total", 0)}')
                self.stdout.write(f'      N3: {datos.get("total_n3", 0)}, N4: {datos.get("total_n4", 0)}')
                self.stdout.write(f'      Niveles: 1={datos.get("nivel_1", 0)}, 2={datos.get("nivel_2", 0)}, 3={datos.get("nivel_3", 0)}, 4={datos.get("nivel_4", 0)}')
            
            # 2. Verificar match con pg_dependencias_inei
            self.stdout.write('\n2. Verificando match con pg_dependencias_inei...')
            connection = connections['alertas_db']
            
            with connection.cursor() as cursor:
                cursor.execute("""
                    SELECT "sIdDependencia", "establecimiento", "dpto_inei"
                    FROM pg_dependencias_inei
                    ORDER BY "sIdDependencia"
                """)
                dependencias_inei = {str(row[0]): {'establecimiento': row[1], 'dpto': row[2]} for row in cursor.fetchall()}
            
            self.stdout.write(f'   Total dependencias en pg_dependencias_inei: {len(dependencias_inei)}')
            
            # Verificar matches
            matches = 0
            sin_match = []
            
            for codigo in list(alertas_por_dep.keys())[:20]:
                info = obtener_info_dependencia_inei(codigo)
                if info:
                    matches += 1
                    self.stdout.write(f'   [OK] {codigo} -> {info.get("establecimiento", "N/A")}')
                else:
                    sin_match.append(codigo)
                    self.stdout.write(f'   [ERROR] {codigo} -> NO ENCONTRADO')
            
            self.stdout.write(f'\n   Matches encontrados: {matches}/{min(20, len(alertas_por_dep))}')
            if sin_match:
                self.stdout.write(f'   Sin match: {sin_match[:10]}')
            
            # 3. Verificar coordenadas
            self.stdout.write('\n3. Verificando coordenadas...')
            coordenadas_encontradas = 0
            sin_coordenadas = []
            
            for codigo in list(alertas_por_dep.keys())[:20]:
                coords = obtener_coordenadas_dependencia(codigo)
                if coords:
                    coordenadas_encontradas += 1
                    self.stdout.write(f'   [OK] {codigo} -> [{coords[0]}, {coords[1]}]')
                else:
                    sin_coordenadas.append(codigo)
                    self.stdout.write(f'   [ERROR] {codigo} -> SIN COORDENADAS')
            
            self.stdout.write(f'\n   Coordenadas encontradas: {coordenadas_encontradas}/{min(20, len(alertas_por_dep))}')
            if sin_coordenadas:
                self.stdout.write(f'   Sin coordenadas: {sin_coordenadas[:10]}')
            
            # 4. Verificar formato de códigos en las tablas
            self.stdout.write('\n4. Verificando formato de códigos en n3 y n4...')
            with connection.cursor() as cursor:
                cursor.execute("""
                    SELECT DISTINCT "sIdDependencia"
                    FROM saftm_tabla_n3
                    WHERE "sIdDependencia" IS NOT NULL
                    AND "outliers_arima" >= 1
                    LIMIT 10
                """)
                codigos_n3 = [str(row[0]) for row in cursor.fetchall()]
                
                cursor.execute("""
                    SELECT DISTINCT "sIdDependencia"
                    FROM saftm_tabla_n4
                    WHERE "sIdDependencia" IS NOT NULL
                    AND "outliers_arima" >= 1
                    LIMIT 10
                """)
                codigos_n4 = [str(row[0]) for row in cursor.fetchall()]
            
            self.stdout.write(f'   Códigos en n3 (con outliers >= 1): {codigos_n3}')
            self.stdout.write(f'   Códigos en n4 (con outliers >= 1): {codigos_n4}')
            
            # Verificar si estos códigos están en pg_dependencias_inei
            self.stdout.write('\n5. Verificando si estos códigos están en pg_dependencias_inei...')
            todos_codigos = list(set(codigos_n3 + codigos_n4))
            for codigo in todos_codigos[:10]:
                with connection.cursor() as cursor:
                    cursor.execute("""
                        SELECT "sIdDependencia", "establecimiento"
                        FROM pg_dependencias_inei
                        WHERE "sIdDependencia" = %s
                    """, [codigo])
                    resultado = cursor.fetchone()
                    if resultado:
                        self.stdout.write(f'   [OK] {codigo} -> {resultado[1]}')
                    else:
                        # Intentar con diferentes formatos
                        codigo_2_digitos = codigo.zfill(2) if codigo.isdigit() else codigo
                        cursor.execute("""
                            SELECT "sIdDependencia", "establecimiento"
                            FROM pg_dependencias_inei
                            WHERE "sIdDependencia" = %s
                        """, [codigo_2_digitos])
                        resultado2 = cursor.fetchone()
                        if resultado2:
                            self.stdout.write(f'   [OK] {codigo} (como {codigo_2_digitos}) -> {resultado2[1]}')
                        else:
                            self.stdout.write(f'   [ERROR] {codigo} -> NO ENCONTRADO')
                            
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'\n[ERROR] Error: {str(e)}'))
            import traceback
            self.stdout.write(traceback.format_exc())

