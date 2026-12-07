
library(tidyverse)

rm(list=ls())

setwd(dirname(rstudioapi::getActiveDocumentContext()$path))

# 01 Procesamiento de Alertas Migratorias =======================================================================================================================================================

dia <- as.character(format(seq.Date( from = as.Date("2025-10-30") , to = as.Date("2025-06-01") , by="-1 days" ),"%Y%m%d"))

ALERTAS <- function(DIA) {
  
  max_persistencia <- function(x) { rachas <- rle(x) ;  if (any(rachas$values == 1, na.rm = TRUE)) { return(max(rachas$lengths[rachas$values == 1], na.rm = TRUE)) } else { return(0) } }
  
  datos <- arrow::read_parquet( paste0("series_historicas/Series_Alertas_",DIA,".parquet") ) %>% na.omit() 
  
  fecha <- max(datos$dFechaControl,na.rm=TRUE)- 7
  
  datos <- 
    
    datos %>% 
    
    filter( 
      
      # se filtran los últimos 7 días anteriores de la fecha
      dFechaControl > fecha
      
    ) %>%
    
    mutate(
      
      desviaciones = ifelse( desviaciones >=3 , 1 , 0 )
    ) %>%
    
    select(
      nivel , serie , dFechaControl , desviaciones
    ) %>%
    
    pivot_wider(
       names_from  = dFechaControl
      ,values_from = desviaciones
    ) %>%
    
    rename_with( 
      ~ paste0("D",7:1) , .cols=3:9 
      ) %>%
    
    ungroup() %>%
    
    mutate(
       
       FRECUENCIA    = rowSums( across(c(D7,D6,D5,D4,D3,D2,D1)) , na.rm=TRUE )
      
      ,dFechaControl = as.Date(DIA,"%Y%m%d")
      
    ) %>%
    
    replace( is.na(.) , 0 ) %>% 
    
    mutate(
      
      # Cálculo de la persistencia
      PERSISTENCIA = apply( select(.,D7:D1) , 1 , max_persistencia )
      
      # puntuación de frecuencia
      ,PF = case_when(
         FRECUENCIA %in% 0:2 ~ 1 
        ,FRECUENCIA %in% 3:4 ~ 2 
        ,FRECUENCIA %in% 5:7 ~ 3
        )
      
       # puntuación de persistencia
      ,PP = case_when( 
         PERSISTENCIA %in% 0:1 ~ 1 
        ,PERSISTENCIA %in% 2:3 ~ 2 
        ,PERSISTENCIA %in% 4:7 ~ 3
        )
      
      # determinacion del puntaje de riesgo
      ,PR = PF*PP
      
      # determinacion del nivel de riesgo
      ,RIESGO = case_when( 
          PR %in% 1:2 ~ 1 
        , PR %in% 3:4 ~ 2 
        , PR %in% 6:9 ~ 3 
        )
      
      # como factor
      ,across( c(PF,PP,RIESGO) , ~factor( . , levels=1:3 , labels=c("1 Bajo","2 Medio","3 Alto") ) )
      
      # sTipo
      ,sTipo = substring(serie,1,1)
      
      # Nacionalidad
      ,sIdPaisNacionalidad = case_when(  
         nivel == 1 ~ substring(serie,2,4)
        ,nivel == 2 ~ substring(serie,2,4) 
        ,nivel == 3 ~ stringr::str_sub(serie,-3)
        ,nivel == 4 ~ stringr::str_sub(serie,-6,-4) 
        ,TRUE ~ NA_character_  
        )
      
      # Departamento
      ,dpto_inei = case_when( 
         nivel == 2 ~    stringr::str_sub(serie,-2) 
        ,TRUE       ~ NA_character_ 
        )
      
      # Dependencia
      ,sIdDependencia = case_when( 
         nivel == 3 ~  stringr::str_sub(serie,2,-4) 
        ,nivel == 4 ~  substring(serie,2,nchar(serie)-6) 
        ,TRUE       ~ NA_character_ 
        )
      
      # Grupo etáreo
      ,etareo = case_when( 
         nivel == 4 ~ stringr::str_sub(serie,-3,-2) 
        ,TRUE       ~ NA_character_ 
        )
      
      # Sexo
      ,sSexo = case_when( 
         nivel == 4 ~ stringr::str_sub(serie,-1) 
        ,TRUE       ~ NA_character_ 
        )
      
      ) %>% 
    
    select( 
      
      nivel, dFechaControl, serie, D7:D1, FRECUENCIA, PF, PERSISTENCIA, PP, PR, RIESGO, sTipo, sIdPaisNacionalidad, dpto_inei, sIdDependencia, etareo, sSexo 
      
      )  %>% 
    
    filter( RIESGO %in% c("3 Alto","2 Medio") ) %>% 
    
    arrange( dFechaControl , sTipo  , nivel , desc(RIESGO) , sIdPaisNacionalidad , dpto_inei , sIdDependencia , etareo , sSexo )
  
  
    return(datos)
}

alertas <- map_dfr( as.character( format(seq.Date(from=as.Date("2025-06-01"),to=as.Date("2025-10-30"),by="1 days"),"%Y%m%d") )  , ALERTAS  )

# guardar en archivo "parquet"
arrow::write_parquet( alertas , paste0("AlertasMigratorias.parquet") )

# guardar en zip
zip( paste0("AlertasMigratorias_",format(Sys.Date(),"%Y%m%d"),".zip") , files = "AlertasMigratorias.parquet" )


# 02 Procesamiento de Reporte de Alertas Migratorias =======================================================================================================================================================

library(tidyverse)  ;  rm(list=ls())   ;   setwd(dirname(rstudioapi::getActiveDocumentContext()$path))

# Procesamiento de Reporte de Alertas desde Junio ----
t0 <- Sys.time()

reporte <- 
  #  datos de alertas migratorias procesados
  arrow::read_parquet( "AlertasMigratorias.parquet" ) %>% 
  as.data.frame() %>% 
  left_join(
    data.frame(   
      sIdPaisNacionalidad = c("AFG","AGI","AHO","ALB","ALG","AND","ANG","ANT","APA","ARL","ARM","ARN","ARU","ASA","AUL","AUR","AVO","AZR","BAH","BAN","BAR","BEL","BEN","BER","BHM","BIR","BLC","BLG","BLR","BOL","BOS","BOT","BRA","BRK","BRU","BUL","BUR","BUT","CAN","CEY","CHA","CHE","CHL","CHN","CHP","CMA","CMB","CMR","CNO","COL","COM","CON","COT","CRI","CRO","CSU","CUB","CUR","CVE","DIN","DJI","DOM","EAU","ECU","EGI","ERI","ESC","ESH","ESL","ESP","EST","ESV","ETI","FIJ","FIL","FIN","FRA","GAB","GAM","GBI","GEC","GEO","GHA","GRA","GRB","GRE","GRO","GUA","GUF","GUN","GUY","HAI","HNK","HOL","HON","HUN","IDI","IDO","ING","IRK","IRL","IRN","ISA","ISL","ISM","ISR","ITA","JAM","JAP","JOR","KAZ","KEN","KIR","KOS","KRG","KUW","LAO","LBA","LBE","LBI","LES","LET","LIE","LIT","LTV","LUX","MAC","MAD","MAL","MAR","MAT","MAU","MCU","MEX","MIC","MLB","MLD","MLI","MLT","MLW","MNC","MNE","MNG","MOL","MOZ","MYA","NAM","NAU","NEP","NGR","NIA","NIC","NNN","NOR","NZE","OMA","PAK","PAL","PAN","PAP","PAR","PBA","PER","PLW","POL","POR","PRI","PYF","QAT","RCE","RDC","RDO","RFA","ROD","RUM","RUS","RWA","SAF","SAL","SAM","SCN","SEN","SEY","SIK","SIN","SIR","SKN","SLE","SLU","SMR","SOM","SRB","SRI","STP","SUD","SUE","SUI","SUR","SVG","SWA","SYM","TAY","TAZ","TLD","TLS","TOG","TON","TRI","TRK","TUN","TUR","TUV","TWN","UCR","UGA","URU","USA","UZB","VAN","VAT","VEN","VIE","YRA","YUG","ZAI","ZAM","ZIM") 
      ,sPais              = c("Afghanistan","Aguas Internacionales","Antillas Holandesas","Albania","Algeria","Andorra","Angola","Antigua Y Barbuda","Apatrida","Argelia","Armenia","Argentina","Aruba","Arabia Saudita","Australia","Austria","Alto Volta","Azerbaiyan","Bahrein","Bangladesh","Barbados","Belgica","Benin","Bermudas","Bahamas","Birmania","Belice","Belarus","Bielorrusia","Bolivia","Bosnia Y Herzegovina","Botswana","Brasil","Burkina Faso","Brunei","Bulgaria","Burundi","Bhutan","Canada","Ceylan","Chad","Rep. Checa","Chile","China (rep.popular)","Chipre","Costa Marfil","Camboya","Camerun","Corea Del Norte","Colombia","Comoras (isl)","Congo","Costa De Marfil","Costa Rica","Croacia","Corea Del Sur","Cuba","Curazao","Cabo Verde","Dinamarca","Djibouti","Dominica","Emiratos Arabes Unidos","Ecuador","Egipto","Eritrea","Escocia","Saharaui","Eslovenia","España","Estonia","Eslovaquia","Etiopia","Fiyi","Filipinas","Finlandia","Francia","Gabón","Gambia","Guinea Bissau","Guinea Ecuatorial","Georgia","Ghana","Granada","Gran Bretaña","Grecia","Groenlandia","Guatemala","Guyana Francesa","Guinea","Guyana","Haiti","Hong Kong","Holanda","Honduras","Hungria","India","Indonesia","Inglaterra","Iraq","Irlanda","Iran","Salomon Isla","Islandia","Islas Marshall","Israel","Italia","Jamaica","Japón","Jordania","Kazajstan","Kenia","Kiribati","Kosovo","Kirguistan","Kuwait","Laos","Libano","Liberia","Libia","Lesotho","Letonia","Liechtenstein","Lituania","Letonia (latvia)","Luxemburgo","Macedonia (ex Rep. Yug.)","Madagascar","Maldivas","Marruecos","Mauritania","Mauricio","Macao","Mexico","Micronesia","Malasia","Moldavia","Mali","Malta","Malawi","Monaco","Montenegro","Mongolia","Moldavia","Mozambique","Myanmar (birmania)","Namibia","Nauru","Nepal","Niger","Nigeria","Nicaragua","NNN","Noruega","Nueva Zelanda","Oman","Pakistan","Palestina","Panama","Papua (ng)","Paraguay","Paises Bajos","Peru","Palaos","Polonia","Portugal","Pto.rico","Polinesia Francesa","Qatar","Rep. Centroafricana","Rep. Democratica Del Congo","Rep. Dominicana","Alemania","Rodhesia","Rumania","Rusia","Rwanda","Sudafrica","El Salvador","Samoa Occidental","San Cristobal Y Nieves","Senegal","Seychelles","Sikkim","Singapur","Siria","Saint Kitis Y Nevis","Sierra Leona","Santa Lucia","San Marino","Somalia","Serbia","Sri Lanka","Santo Tome Y Principe","Sudan","Suecia","Suiza","Surinam","San Vicente Y Las Granadinas","Swazilandia","Serbia Y Montenegro","Tayikistan","Tanzania","Tailandia","Timor Oriental","Togo","Tonga","Trini.tobag","Turkmenistan","Tunez","Turquia","Tuvalu","Taiwan (chn)","Ucrania","Uganda","Uruguay","Ee.uu","Uzbekistan","Vanuatu","Vaticano","Venezuela","Vietnam","Yemen","R.f.yugoslavia","Zaire","Zambia","Zimbabwe")
      ,sContinente        = c("Asia","NO DEFINIDO","América del Centro","Europa","Africa","Europa","Africa","América del Centro","NO DEFINIDO","Africa","Asia","América del Sur","América del Centro","Asia","Oceanía","Europa","Africa","Asia","Asia","Asia","América del Centro","Europa","Africa","América del Centro","América del Centro","Asia","América del Centro","Europa","Europa","América del Sur","Europa","Africa","América del Sur","Africa","Asia","Europa","Africa","Asia","América del Norte","Asia","Africa","Europa","América del Sur","Asia","Europa","Africa","Asia","Africa","Asia","América del Sur","Africa","Africa","Africa","América del Centro","Europa","Asia","América del Centro","América del Centro","Africa","Europa","Africa","América del Centro","Asia","América del Sur","Africa","Africa","Europa","Africa","Europa","Europa","Europa","Europa","Africa","Oceanía","Asia","Europa","Europa","Africa","Africa","Africa","Africa","Europa","Africa","América del Centro","Europa","Europa","Europa","América del Centro","América del Sur","Africa","América del Sur","América del Centro","Asia","Europa","América del Centro","Europa","Asia","Asia","Europa","Asia","Europa","Asia","Oceanía","Europa","Oceanía","Asia","Europa","América del Centro","Asia","Asia","Asia","Africa","Oceanía","Europa","Asia","Asia","Asia","Asia","Africa","Africa","Africa","Europa","Europa","Europa","Europa","Europa","Europa","Africa","Asia","Africa","Africa","Africa","Asia","América del Norte","Oceanía","Asia","Europa","Africa","Europa","Africa","Europa","Europa","Asia","Europa","Africa","Asia","Africa","Oceanía","Asia","Africa","Africa","América del Centro","NO DEFINIDO","Europa","Oceanía","Asia","Asia","Asia","América del Centro","Oceanía","América del Sur","Europa","América del Sur","Oceanía","Europa","Europa","América del Centro","Oceanía","Asia","Africa","Africa","América del Centro","Europa","Africa","Europa","Europa","Africa","Africa","América del Centro","Oceanía","América del Centro","Africa","Africa","Asia","Asia","Asia","América del Centro","Africa","América del Centro","Europa","Africa","Europa","Asia","Africa","Africa","Europa","Europa","Asia","América del Centro","Africa","Europa","Asia","Africa","Asia","Asia","Africa","Oceanía","América del Centro","Asia","Africa","Europa","Oceanía","Asia","Europa","Africa","América del Sur","América del Norte","Asia","Oceanía","Europa","América del Sur","Asia","Africa","Europa","Africa","Africa","Africa")
      ) 
    ,by = "sIdPaisNacionalidad"
    ) %>% 
  # detalle de dependencias
  left_join(
    data.frame(
      sIdDependencia   = c("01","02","03","04","05","06","08","09","10","100","101","102","104","105","107","108","11","110","111","112","115","116","117","118","119","12","120","121","123","124","13","14","15","17","19","20","200","21","22","25","26","27","29","30","31","33","35","37","38","39","40","41","42","43","44","47","48","49","50","51","53","54","55","56","58","59","60","62","63","64","65","66","67","68","69","70","71","74","76","77","78","80","81","82","83","84","85","90","91","92","93","96","97","98","99","ADP","ADV","APR","COD","ILO","IND","ISL","MAP","MCC","MCH","MCL","MCT","MCU","MLN","MPI")
      ,establecimiento = c("JZ - TUMBES (Tumbes)","PCF - AGUAS VERDES (Tumbes)","PCM - PUERTO JULI (Puno)","PCM - PUERTO PUNO  (Puno)","PCM - A.I.I.M.C. Juliaca (Puno)","JZ - PIURA (Piura)","PCM - TALARA (Piura)","PCM - PUERTO PAITA (Piura)","PCF - LA TINA (Piura)","JZ - LIMA (Servicio Web Breña)","JZ - LIMA (Lima Norte-SMP)","JZ - LIMA (Lima Sur-SJM)","PCF - ANGAMOS (Loreto)","PCM - A.I.C.M.P. (La Libertad)","JZ - LIMA (Breña)","JZ - LIMA (Lima V)","PCF - EL ALAMOR (Piura)","JZ - LIMA (Jockey Plaza)","JZ - LIMA (San Juan de Miraflores)","JZ - CALLAO (MAC Callao)","CEBAF - LA TINA (Piura)","PCM - PUERTO MAYOR (Loreto)","PCF - TRIPARTITO (Tacna)","PCM - PTO CHANCAY (Lima)","PCM - GRUPO AEREO 8 (Callao)","PCM - PUERTO CHIMBOTE  (Ancash)","PCM - A.I.D.A.R. (Ucayali)","PCM - PUERTO PISCO (Ica)","PCM - PTO MALDONADO AIPA (Madre de Dios)","PCF - TINICACHI (Puno)","CEBAF - TUMBES (Tumbes)","PCM - A.I.A.V.A. (Cusco)","JZ - CHICLAYO (La Libertad)","PCF - LA BALSA (Cajamarca)","PCM - A.N.P.C.R (Tumbes)","JZ - TRUJILLO (La Libertad)","Ministerio de Relaciones Exteriores","PCM - PUERTO CHICAMA (La Libertad)","PCM - PUERTO SALAVERRY (La Libertad)","JZ - LIMA (Lima)","PCM - PUERTO CALLAO (Callao)","PCM - A.I.J.CH. (Callao)","PUERTO SUPE (Lima)","PCM - A.I.A.R.B. (Arequipa)","PCM - PUERTO MATARANI (Arequipa)","PCM - A.I.C.F.R.E.O. (Pisco)","JZ - IQUITOS (Loreto)","PCF - SANTA ROSA (Loreto)","PCF - CABO PANTOJA (Loreto)","PCM - A.I.F.S.V. (Loreto)","JZ - PUCALLPA (Ucayali)","PCF - CARANCAS (Puno)","PCF - PURUS (Ucayali)","JZ - PUERTO MALDONADO (Madre de Dios)","PCF - IÑAPARI (Madre de Dios)","JZ - CHIMBOTE (Ancash)","JZ - CUSCO","PCM - A.I.C.F.R.E.O. (Pisco)","PCM - CABALLOCOCHA (Loreto)","JZ - AREQUIPA","PCM - PUERTO MATARANI (Arequipa)","PCM - A.I.J.A.Q. (Lambayeque)","JZ - ICA","JZ - PISCO","PCF - BALSA MIGRATORIA-RIO AMAZONAS (Loreto)","JZ - LIMA (MAC Lima Este)","PCF - ISLANDIA (Loreto)","JZ - ILO (Moquegua)","PCF - SOPLÍN VARGAS (Loreto)","TACNA-RALLY_DAKAR (Tacna)","JZ - TACNA (Tacna)","PCF - SANTA ROSA (Tacna)","PCF - ALTO PERU - Integ.Vial Collpa (Tacna)","PCM - FERROCARRIL (Tacna)","JZ - PUNO (Puno)","PCF - DESAGUADERO (Puno)","PCM - PUERTO JULI (Puno)","PCF - KASANI (Puno)","PCF - TILALI (Puno)","PCF - ESPINDOLA (Piura)","PCM - CHIMBOTE (Loreto)","PCF TUMBES-CEBAFEV1PER (Tumbes)","PCF TUMBES-CEBAFEV1ECU (Tumbes)","JZ - LIMA (La Molina)","JZ - TARAPOTO (San Martín)","JZ - CALLAO (Ventanilla)","CEBAF - DESAGUADERO (Puno)","JZ - LIMA (Miraflores)","JZ - LIMA (Ate)","JZ - HUANCAYO (Junín)","PCM - PUERTO BAYOVAR (Piura)","PCF - EL ESTRECHO (Loreto)","PCF - SAN LORENZO (Madre de Dios)","PCF - SHIRINGAYOC (Madre de Dios)","PCF - BREU (Ucayali)","JZ - LIMA (Puruchuco)","JZ - LIMA (Villa María Triunfo)","JZ - LIMA (Real Plaza Primavera)","JZ - TACNA (MAC Moquegua)","JZ - ICA","JZ - LIMA (Independencia)","PCF - ISLANDIA (Loreto)","JZ - AREQUIPA (MAC Porongoche)","JZ - CAJAMARCA (MAC Cajamarca)","JZ - HUANUCO (MAC Huánuco)","JZ - LORETO (MAC Loreto)","JZ - LA LIBERTAD MAC (La Libertad)","JZ - UCAYALI MAC (Ucayali)","JZ - LIMA (MAC Lima Norte)","JZ - PIURA (MAC Piura)")
      ,cod_dpto        = c("24","24","21","21","21","20","20","20","20","15","15","15","16","13","15","15","20","15","15","07","20","16","23","15","07","02","25","11","17","21","24","08","13","06","24","13","15","13","13","15","07","07","15","04","04","11","16","16","16","16","25","21","25","17","17","02","08","11","16","04","04","14","11","11","16","15","16","18","16","23","23","23","23","23","21","21","21","21","21","20","16","24","24","15","22","07","21","15","15","12","20","16","17","17","25","15","15","15","18","18","15","16","04","06","10","16","13","25","15","20")
      ,dpto            = c("TUMBES","TUMBES","PUNO","PUNO","PUNO","PIURA","PIURA","PIURA","PIURA","LIMA","LIMA","LIMA","LORETO","LA LIBERTAD","LIMA","LIMA","PIURA","LIMA","LIMA","CALLAO","PIURA","LORETO","TACNA","LIMA","CALLAO","ANCASH","UCAYALI","ICA","MADRE DE DIOS","PUNO","TUMBES","CUSCO","LA LIBERTAD","CAJAMARCA","TUMBES","LA LIBERTAD","LIMA","LA LIBERTAD","LA LIBERTAD","LIMA","CALLAO","CALLAO","LIMA","AREQUIPA","AREQUIPA","ICA","LORETO","LORETO","LORETO","LORETO","UCAYALI","PUNO","UCAYALI","MADRE DE DIOS","MADRE DE DIOS","ANCASH","CUSCO","ICA","LORETO","AREQUIPA","AREQUIPA","LAMBAYEQUE","ICA","ICA","LORETO","LIMA","LORETO","MOQUEGUA","LORETO","TACNA","TACNA","TACNA","TACNA","TACNA","PUNO","PUNO","PUNO","PUNO","PUNO","PIURA","LORETO","TUMBES","TUMBES","LIMA","SAN MARTIN","CALLAO","PUNO","LIMA","LIMA","JUNIN","PIURA","LORETO","MADRE DE DIOS","MADRE DE DIOS","UCAYALI","LIMA","LIMA","LIMA","MOQUEGUA","MOQUEGUA","LIMA","LORETO","AREQUIPA","CAJAMARCA","HUANUCO","LORETO","LA LIBERTAD","UCAYALI","LIMA","PIURA")
    )
  ,by = "sIdDependencia"  
  ) %>% 
  # completar dpto_inei en nivel 4
  mutate(
    dpto_inei  = ifelse( nivel %in% 3:4 & is.na(dpto_inei)==TRUE , cod_dpto , dpto_inei )
  ) %>%
  mutate(
     nivel  = factor( nivel )
    ,sTipo  = factor( sTipo )
    ,anio   = factor( as.integer(format(dFechaControl,"%Y")) )
    ,mes    = factor( as.integer(format(dFechaControl,"%m")) )
    ,dia    = factor( as.integer(format(dFechaControl,"%d")) )
    ,sSexo  = factor( sSexo  , levels=c("M","F")        , labels=c("Masculino","Femenino") )
    ,etareo = factor( etareo , levels=c("ME","AD","AM") , labels=c("1 Menor Edad","2 Adulto","3 Adulto Mayor") )
  ) %>% 
  arrange( dFechaControl , nivel , desc(RIESGO) , sIdPaisNacionalidad ) %>% 
  select(-cod_dpto)

# guardar reporte
arrow::write_parquet( reporte , "Reporte_AlertasMigratorias.parquet" )
rio::export( reporte , file="Reporte_AlertasMigratorias.xlsx" )

zip( paste0("Reporte_AlertasMigratorias_",format(Sys.Date(),"%Y%m%d"),".zip") , files = "Reporte_AlertasMigratorias.parquet" )

t1 <- Sys.time()

# tiempo de ejecución
Tiempo_De_Ejecucion <- round( difftime( t1 , t0 ,units = "mins" ) , 1 )
print( Tiempo_De_Ejecucion )



# rio::export( alertas , file="~/ALERTAS.xlsx" )

# a <- df %>% filter(dFechaControl=="2025-10-03",RIESGO=="3 Alto")

DIA = c("1/06/2025","2/06/2025","3/06/2025","6/06/2025","7/06/2025","8/06/2025","9/06/2025","10/06/2025","11/06/2025","12/06/2025","16/06/2025","17/06/2025","18/06/2025","19/06/2025","20/06/2025","21/06/2025","22/06/2025","23/06/2025","24/06/2025","30/06/2025","4/07/2025","5/07/2025","7/07/2025","8/07/2025","9/07/2025","10/07/2025","11/07/2025","12/07/2025","13/07/2025","14/07/2025","15/07/2025","16/07/2025","17/07/2025","18/07/2025","19/07/2025","20/07/2025","21/07/2025","22/07/2025","23/07/2025","24/07/2025","25/07/2025","26/07/2025","27/07/2025","28/07/2025","29/07/2025","30/07/2025","31/07/2025","1/08/2025","2/08/2025","3/08/2025","4/08/2025","5/08/2025","6/08/2025","7/08/2025","8/08/2025","9/08/2025","10/08/2025","11/08/2025","12/08/2025","13/08/2025","14/08/2025","15/08/2025","16/08/2025","17/08/2025","18/08/2025","19/08/2025","20/08/2025","22/08/2025","23/08/2025","24/08/2025","25/08/2025","26/08/2025","27/08/2025","28/08/2025","3/09/2025","4/09/2025","5/09/2025","6/09/2025","7/09/2025","8/09/2025","17/09/2025","18/09/2025","19/09/2025","20/09/2025","25/09/2025","26/09/2025","27/09/2025","28/09/2025","29/09/2025","30/09/2025","1/10/2025","2/10/2025","3/10/2025")

rojos <- data.frame( DIA = DIA , N = 1:(length(DIA))  ) %>% mutate( DIA = as.Date(DIA,"%d/%m/%Y") )

i <- 91
x <- alertas %>%  arrange( dFechaControl , nivel , desc(RIESGO) , sIdPaisNacionalidad ) %>% filter( FRECUENCIA > 0 , dFechaControl==rojos$DIA[i] , RIESGO %in% c("3 Alto","2 Medio") )

y <- x %>% select(sIdPaisNacionalidad,nivel,dpto_inei,departamento,sIdDependencia,establecimiento) %>% distinct()

dep <- na.omit(unique(y$sIdDependencia))
