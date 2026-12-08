-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: superisleno
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `productos`
--

DROP TABLE IF EXISTS `productos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `productos` (
  `id` int NOT NULL AUTO_INCREMENT,
  `categoria_id` int NOT NULL,
  `nombre` varchar(150) NOT NULL,
  `descripcion` text,
  `sku` varchar(50) NOT NULL,
  `codigo_barra` varchar(20) DEFAULT NULL,
  `precio` decimal(10,2) NOT NULL,
  `unidad_medida` enum('unidad','libra','kg','litro') NOT NULL DEFAULT 'unidad',
  `stock` decimal(10,3) NOT NULL DEFAULT '0.000',
  `stock_minimo` decimal(10,3) NOT NULL DEFAULT '0.000',
  `imagen_url` varchar(255) DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_productos_sku` (`sku`),
  KEY `idx_prod_categoria` (`categoria_id`),
  KEY `idx_prod_nombre` (`nombre`),
  CONSTRAINT `fk_prod_categoria` FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`),
  CONSTRAINT `ck_productos` CHECK (((`precio` >= 0) and (`stock` >= 0) and (`stock_minimo` >= 0)))
) ENGINE=InnoDB AUTO_INCREMENT=190 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `productos`
--

LOCK TABLES `productos` WRITE;
/*!40000 ALTER TABLE `productos` DISABLE KEYS */;
INSERT INTO `productos` VALUES (1,1,'Banano','Banano maduro, precio por libra','FRU-001',NULL,8.00,'libra',117.500,20.000,NULL,1),(2,1,'Manzana roja','Manzana roja importada','FRU-002',NULL,12.00,'unidad',80.000,15.000,NULL,1),(3,1,'Naranja','Naranja de jugo, precio por libra','FRU-003',NULL,10.00,'libra',90.000,15.000,NULL,1),(4,1,'Piña','Piña dulce, unidad mediana','FRU-004',NULL,35.00,'unidad',40.000,8.000,NULL,1),(5,1,'Papaya','Papaya madura, unidad mediana','FRU-005',NULL,40.00,'unidad',30.000,6.000,NULL,1),(6,1,'Aguacate','Aguacate criollo','FRU-006',NULL,15.00,'unidad',54.000,10.000,NULL,1),(7,1,'Limón','Limón, precio por libra','FRU-007',NULL,15.00,'libra',50.000,10.000,NULL,1),(8,1,'Tomate','Tomate fresco, precio por libra','VER-001',NULL,14.00,'libra',100.000,20.000,NULL,1),(9,1,'Cebolla blanca','Cebolla blanca, precio por libra','VER-002',NULL,12.00,'libra',100.000,20.000,NULL,1),(10,1,'Papa','Papa blanca, precio por libra','VER-003',NULL,13.00,'libra',150.000,25.000,NULL,1),(11,1,'Zanahoria','Zanahoria fresca, precio por libra','VER-004',NULL,11.00,'libra',80.000,15.000,NULL,1),(12,1,'Lechuga','Lechuga fresca, unidad','VER-005',NULL,20.00,'unidad',40.000,8.000,NULL,1),(13,1,'Plátano','Plátano verde, unidad','VER-006',NULL,6.00,'unidad',150.000,30.000,NULL,1),(14,2,'Pechuga de pollo','Pechuga sin hueso, precio por libra','CAR-001',NULL,45.00,'libra',60.000,10.000,NULL,1),(15,2,'Muslo de pollo','Muslo con piel, precio por libra','CAR-002',NULL,28.00,'libra',70.000,10.000,NULL,1),(16,2,'Carne molida de res','Carne molida especial, por libra','CAR-003',NULL,75.00,'libra',43.500,10.000,NULL,1),(17,2,'Lomo de cerdo','Lomo de cerdo, precio por libra','CAR-004',NULL,60.00,'libra',40.000,8.000,NULL,1),(18,2,'Chorizo','Chorizo criollo, precio por libra','CAR-005',NULL,55.00,'libra',28.500,8.000,NULL,1),(19,2,'Filete de tilapia','Filete fresco, precio por libra','CAR-006',NULL,70.00,'libra',27.000,6.000,NULL,1),(20,3,'Leche entera 1 L','Leche entera pasteurizada','LAC-001',NULL,28.00,'litro',100.000,20.000,NULL,1),(21,3,'Queso fresco','Queso fresco, precio por libra','LAC-002',NULL,60.00,'libra',40.000,8.000,NULL,1),(22,3,'Cuajada','Cuajada fresca, precio por libra','LAC-003',NULL,65.00,'libra',13.500,6.000,NULL,1),(23,3,'Crema','Crema fresca 200 g','LAC-004',NULL,35.00,'unidad',50.000,10.000,NULL,1),(24,3,'Mantequilla','Mantequilla con sal 225 g','LAC-005',NULL,40.00,'unidad',45.000,10.000,NULL,1),(25,3,'Yogurt natural 1 L','Yogurt natural sin azúcar','LAC-006',NULL,55.00,'unidad',40.000,8.000,NULL,1),(26,3,'Huevos (docena)','Huevos blancos, 12 unidades','LAC-007',NULL,55.00,'unidad',74.000,15.000,NULL,1),(27,4,'Arroz','Arroz blanco grano largo, por libra','ABA-001',NULL,18.00,'libra',198.000,40.000,NULL,1),(28,4,'Frijoles rojos','Frijol rojo seda, por libra','ABA-002',NULL,28.00,'libra',150.000,30.000,NULL,1),(29,4,'Azúcar','Azúcar blanca, por libra','ABA-003',NULL,15.00,'libra',178.000,30.000,NULL,1),(30,4,'Aceite vegetal 1 L','Aceite vegetal comestible','ABA-004',NULL,55.00,'litro',41.000,15.000,NULL,1),(31,4,'Sal 1 lb','Sal yodada refinada','ABA-005',NULL,10.00,'unidad',100.000,20.000,NULL,1),(32,4,'Espagueti 400 g','Pasta espagueti','ABA-006',NULL,20.00,'unidad',90.000,20.000,NULL,1),(33,4,'Harina de maíz 2 lb','Harina de maíz para tortillas','ABA-007',NULL,30.00,'unidad',80.000,15.000,NULL,1),(34,4,'Café molido 1 lb','Café molido tostado','ABA-008',NULL,85.00,'unidad',50.000,10.000,NULL,1),(35,4,'Pan de molde','Pan blanco de molde','ABA-009',NULL,45.00,'unidad',16.000,10.000,NULL,1),(36,4,'Atún en lata','Atún en agua 140 g','ABA-010',NULL,25.00,'unidad',107.000,25.000,NULL,1),(37,5,'Agua purificada 600 ml','Botella de agua purificada','BEB-001',NULL,10.00,'unidad',179.000,40.000,NULL,1),(38,5,'Agua purificada galón','Galón de agua purificada','BEB-002',NULL,35.00,'unidad',60.000,12.000,NULL,1),(39,5,'Gaseosa cola 2.5 L','Gaseosa sabor cola','BEB-003',NULL,45.00,'unidad',80.000,15.000,NULL,1),(40,5,'Jugo de naranja 1 L','Jugo de naranja pasteurizado','BEB-004',NULL,38.00,'unidad',60.000,12.000,NULL,1),(41,5,'Té frío 500 ml','Té frío sabor limón','BEB-005',NULL,18.00,'unidad',90.000,20.000,NULL,1),(42,6,'Detergente en polvo 1 kg','Detergente para ropa','LIM-001',NULL,55.00,'unidad',46.000,10.000,NULL,1),(43,6,'Cloro 1 L','Cloro desinfectante','LIM-002',NULL,22.00,'litro',60.000,12.000,NULL,1),(44,6,'Jabón lavaplatos','Lavaplatos líquido 500 ml','LIM-003',NULL,30.00,'unidad',50.000,10.000,NULL,1),(45,6,'Papel higiénico x4','Paquete de 4 rollos','LIM-004',NULL,40.00,'unidad',80.000,15.000,NULL,1),(46,6,'Desinfectante 1 L','Desinfectante multiusos aroma lavanda','LIM-005',NULL,38.00,'litro',42.000,10.000,NULL,1),(47,6,'Esponja de cocina','Esponja doble cara','LIM-006',NULL,12.00,'unidad',70.000,15.000,'https://pub-f0218a169a4b40ccb24c7c650d4308fa.r2.dev/productos/19014e86-5e9e-4781-b53a-a9da115db2b4.png',1),(189,5,'Monster Energy',NULL,'BEB-007',NULL,45.00,'unidad',69.000,30.000,'https://pub-f0218a169a4b40ccb24c7c650d4308fa.r2.dev/productos/448d5310-2d0f-47f5-8975-7826476a05b4.webp',1);
/*!40000 ALTER TABLE `productos` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-07 22:59:56
