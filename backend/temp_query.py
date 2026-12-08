from django.db import connections
cursor = connections["alertas_db"].cursor()
cursor.execute("SELECT DISTINCT \"sIdDependencia\", COUNT(*) FROM alertas WHERE \"nivel\"::text = '4' GROUP BY \"sIdDependencia\" ORDER BY COUNT(*) DESC LIMIT 5")
print(cursor.fetchall())
cursor.close()
