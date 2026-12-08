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
-- Table structure for table `pedidos_detalles`
--

DROP TABLE IF EXISTS `pedidos_detalles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pedidos_detalles` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `pedido_id` bigint NOT NULL,
  `producto_id` int NOT NULL,
  `cantidad` decimal(10,3) NOT NULL,
  `precio_unitario` decimal(10,2) NOT NULL,
  `sustitucion` enum('sustituir','omitir') NOT NULL DEFAULT 'sustituir',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_det_pedido_producto` (`pedido_id`,`producto_id`),
  KEY `idx_det_producto` (`producto_id`),
  CONSTRAINT `fk_det_pedido` FOREIGN KEY (`pedido_id`) REFERENCES `pedidos` (`id`),
  CONSTRAINT `fk_det_producto` FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`),
  CONSTRAINT `ck_det` CHECK (((`cantidad` > 0) and (`precio_unitario` >= 0)))
) ENGINE=InnoDB AUTO_INCREMENT=22 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pedidos_detalles`
--

LOCK TABLES `pedidos_detalles` WRITE;
/*!40000 ALTER TABLE `pedidos_detalles` DISABLE KEYS */;
INSERT INTO `pedidos_detalles` VALUES (1,1,30,1.000,55.00,'sustituir'),(2,1,36,1.000,25.00,'sustituir'),(3,1,27,2.000,18.00,'sustituir'),(4,1,29,2.000,15.00,'sustituir'),(5,1,1,2.500,8.00,'sustituir'),(6,1,6,6.000,15.00,'sustituir'),(7,2,189,10.000,45.00,'omitir'),(8,3,189,11.000,45.00,'sustituir'),(9,4,35,24.000,45.00,'sustituir'),(10,5,22,10.000,65.00,'sustituir'),(11,6,22,6.500,65.00,'sustituir'),(12,6,46,3.000,38.00,'sustituir'),(13,7,37,21.000,10.00,'sustituir'),(14,7,18,6.500,55.00,'sustituir'),(15,7,19,3.000,70.00,'sustituir'),(16,8,16,6.500,75.00,'sustituir'),(17,9,30,18.000,55.00,'sustituir'),(18,10,30,10.000,55.00,'sustituir'),(19,11,26,6.000,55.00,'sustituir'),(20,12,42,4.000,55.00,'sustituir'),(21,12,36,12.000,25.00,'sustituir');
/*!40000 ALTER TABLE `pedidos_detalles` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-07 22:59:55
