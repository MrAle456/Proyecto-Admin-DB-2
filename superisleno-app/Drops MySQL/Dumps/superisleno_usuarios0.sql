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
-- Table structure for table `usuarios`
--

DROP TABLE IF EXISTS `usuarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `usuarios` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) NOT NULL,
  `apellido` varchar(50) NOT NULL,
  `correo` varchar(100) NOT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `contrasena` varchar(255) NOT NULL,
  `rol` enum('cliente','admin','empleado') NOT NULL DEFAULT 'cliente',
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `fecha_registro` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_usuarios_correo` (`correo`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `usuarios`
--

LOCK TABLES `usuarios` WRITE;
/*!40000 ALTER TABLE `usuarios` DISABLE KEYS */;
INSERT INTO `usuarios` VALUES (1,'Admin','Superisleño','admin@superisleno.com','90000001','$2b$10$/0RhXkG6bn2hHEquWnhY.uLTef3XHw.TnaP1poC7.2LKH6VzuohnS','admin',1,'2026-12-04 19:38:23'),(2,'Elena','Martínez','empleado@superisleno.com','90000002','$2b$10$8l/zPwdNktunJR9nFYMrQehs4flwe5nTtfJfNk9bKSuGQeMQOvD3O','empleado',1,'2026-12-04 19:38:23'),(3,'María','López','maria@correo.com','98000001','$2b$10$fAikIMSTBf2LsWB7Rf/1teqBzqY/JeS2L0BE2YKJ6IvXupNhapnhS','cliente',1,'2026-12-04 19:38:23'),(4,'Carlos','Reyes','carlos@correo.com','98000002','$2b$10$fAikIMSTBf2LsWB7Rf/1teqBzqY/JeS2L0BE2YKJ6IvXupNhapnhS','cliente',1,'2026-12-04 19:38:23'),(5,'Ana','Flores','ana@correo.com','98000003','$2b$10$fAikIMSTBf2LsWB7Rf/1teqBzqY/JeS2L0BE2YKJ6IvXupNhapnhS','cliente',0,'2026-12-04 19:38:23'),(6,'Alejandro','Ramirez','alejandrojrl2@gmail.com','67676767','$2b$10$O7oSdQmmEThYTco/erhTs.hPxJ24/gNM6P6o4LRBdqgC7VI2bTbxC','cliente',1,'2026-12-06 03:35:02'),(7,'Edwin','Ramirez','prueba@correo.com','69696969','$2b$10$Tt4REXGgURYBip7KEEIxoe8IdbGtKBTrTWAsjrmyyt0bApMSLXmjq','empleado',1,'2026-12-06 22:16:34'),(8,'Miguel','Ramirez','prueba1@correo.com','77777777','$2b$10$xXroygoHiF5VlD3dY6T5yuLEz01vt4.pcpTMFvXCDeXZYC8KTiaoG','cliente',1,'2026-12-06 22:40:37');
/*!40000 ALTER TABLE `usuarios` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-07 22:59:57
