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
-- Table structure for table `pagos`
--

DROP TABLE IF EXISTS `pagos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pagos` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `pedido_id` bigint NOT NULL,
  `metodo_id` int NOT NULL,
  `banco_id` int DEFAULT NULL,
  `monto` decimal(10,2) NOT NULL,
  `estado` enum('pendiente','completo','fallido') NOT NULL DEFAULT 'pendiente',
  `referencia_transaccion` varchar(100) DEFAULT NULL,
  `fecha` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pag_pedido` (`pedido_id`),
  KEY `idx_pag_metodo` (`metodo_id`),
  KEY `idx_pag_banco` (`banco_id`),
  CONSTRAINT `fk_pag_banco` FOREIGN KEY (`banco_id`) REFERENCES `banco` (`id`),
  CONSTRAINT `fk_pag_metodo` FOREIGN KEY (`metodo_id`) REFERENCES `metodo_pago` (`id`),
  CONSTRAINT `fk_pag_pedido` FOREIGN KEY (`pedido_id`) REFERENCES `pedidos` (`id`),
  CONSTRAINT `ck_pagos` CHECK ((`monto` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pagos`
--

LOCK TABLES `pagos` WRITE;
/*!40000 ALTER TABLE `pagos` DISABLE KEYS */;
INSERT INTO `pagos` VALUES (1,1,1,NULL,286.00,'pendiente',NULL,'2026-12-07 17:02:38'),(2,2,1,NULL,480.00,'pendiente',NULL,'2026-12-07 18:05:33'),(3,3,1,NULL,555.00,'pendiente',NULL,'2026-12-07 18:38:35'),(4,4,1,NULL,1140.00,'pendiente',NULL,'2026-12-07 18:41:28'),(5,5,2,NULL,710.00,'pendiente',NULL,'2026-12-07 18:48:19'),(6,6,1,NULL,596.50,'pendiente',NULL,'2026-12-07 18:50:41'),(7,7,1,NULL,837.50,'pendiente',NULL,'2026-12-07 18:55:25'),(8,8,1,NULL,547.50,'pendiente',NULL,'2026-12-07 18:59:08'),(9,9,1,NULL,1050.00,'pendiente',NULL,'2026-12-07 19:02:02'),(10,10,1,NULL,610.00,'pendiente',NULL,'2026-12-07 19:19:33'),(11,11,2,NULL,390.00,'pendiente',NULL,'2026-12-07 22:22:30'),(12,12,2,NULL,580.00,'pendiente',NULL,'2026-12-07 22:54:47');
/*!40000 ALTER TABLE `pagos` ENABLE KEYS */;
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
