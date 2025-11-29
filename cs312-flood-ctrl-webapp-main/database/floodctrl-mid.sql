-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1:3308
-- Generation Time: Nov 28, 2025 at 12:05 PM
-- Server version: 9.1.0
-- PHP Version: 8.3.14

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `floodctrl-mid`
--

DELIMITER $$
--
-- Procedures
--
DROP PROCEDURE IF EXISTS `sp_AddFloor`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_AddFloor` (IN `p_name` VARCHAR(50))   BEGIN
    INSERT INTO floors (name)
    VALUES (p_name);

    SELECT LAST_INSERT_ID() AS new_floor_id;
END$$

DROP PROCEDURE IF EXISTS `sp_AddLocation`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_AddLocation` (IN `p_room_number` VARCHAR(255), IN `p_type` VARCHAR(255), IN `p_latitude` DECIMAL(10,8), IN `p_longitude` DECIMAL(11,8), IN `p_floor_id` INT)   BEGIN
    INSERT INTO locations (room_number, type, latitude, longitude, floor_id)
    VALUES (p_room_number, p_type, p_latitude, p_longitude, p_floor_id);
    
    SELECT LAST_INSERT_ID() AS new_location_id;
END$$

DROP PROCEDURE IF EXISTS `sp_AddUser`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_AddUser` (IN `p_username` VARCHAR(255), IN `p_role` VARCHAR(50), IN `p_password` VARCHAR(255))   BEGIN
    INSERT INTO users (username, role, password) 
    VALUES (p_username, p_role, p_password);
    
    SELECT LAST_INSERT_ID() as new_user_id;
END$$

DROP PROCEDURE IF EXISTS `sp_DeleteFloor`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_DeleteFloor` (IN `p_floor_id` INT)   BEGIN
  DECLARE floor_exists INT DEFAULT 0;
  DECLARE has_locations INT DEFAULT 0;

  SELECT COUNT(*) INTO floor_exists FROM floors WHERE id = p_floor_id;

  IF floor_exists = 0 THEN
    SELECT 0 AS success, 'Floor not found' AS message;
  ELSE
    SELECT COUNT(*) INTO has_locations FROM locations WHERE floor_id = p_floor_id;

    IF has_locations > 0 THEN
      SELECT 0 AS success, 'Cannot delete: floor is in use by existing locations' AS message;
    ELSE
      DELETE FROM floors WHERE id = p_floor_id;
      SELECT 1 AS success, 'Floor deleted successfully' AS message;
    END IF;
  END IF;
END$$

DROP PROCEDURE IF EXISTS `sp_DeleteLocation`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_DeleteLocation` (IN `p_location_id` INT)   BEGIN
    DECLARE location_exists INT DEFAULT 0;
    DECLARE has_references INT DEFAULT 0;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SELECT 0 as success, 'Database error: Cannot delete location due to existing references' as message;
    END;
    
    START TRANSACTION;
    
    SELECT COUNT(*) INTO location_exists 
    FROM locations 
    WHERE id = p_location_id;
    
    IF location_exists = 0 THEN
        SELECT 0 as success, 'Location not found' as message;
    ELSE
            DELETE FROM locations WHERE id = p_location_id;
            SELECT 1 as success, 'Location deleted successfully' as message;
    END IF;
    
    COMMIT;
END$$

DROP PROCEDURE IF EXISTS `sp_DeleteUser`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_DeleteUser` (IN `p_user_id` INT)   BEGIN
    DELETE FROM users WHERE id = p_user_id;
END$$

DROP PROCEDURE IF EXISTS `sp_GetAllFloors`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_GetAllFloors` ()   BEGIN
    SELECT id, name FROM floors ORDER BY name;
END$$

DROP PROCEDURE IF EXISTS `sp_GetAllLocationsExcept`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_GetAllLocationsExcept` (IN `p_exclude_id` INT)   BEGIN
    SELECT * FROM locations WHERE id != p_exclude_id;
END$$

DROP PROCEDURE IF EXISTS `sp_GetAllUsers`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_GetAllUsers` ()   BEGIN
    SELECT id, username, role FROM users ORDER BY id ASC;
END$$

DROP PROCEDURE IF EXISTS `sp_GetDestination`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_GetDestination` (IN `p_destination_id` INT)   BEGIN
    SELECT * FROM locations WHERE id = p_destination_id;
END$$

DROP PROCEDURE IF EXISTS `sp_GetLocations`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_GetLocations` (IN `p_type` VARCHAR(50))   BEGIN
    IF p_type IS NOT NULL AND p_type != '' THEN
        SELECT l.*, f.name as floor_name 
        FROM locations l
        LEFT JOIN floors f ON l.floor_id = f.id
        WHERE l.type = CAST(p_type AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_0900_ai_ci
        ORDER BY l.room_number;
    ELSE
        SELECT l.*, f.name as floor_name 
        FROM locations l
        LEFT JOIN floors f ON l.floor_id = f.id
        ORDER BY l.room_number;
    END IF;
END$$

DROP PROCEDURE IF EXISTS `sp_GetOrCreateFloor`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_GetOrCreateFloor` (IN `p_floor_name` VARCHAR(50))   BEGIN
    DECLARE floor_id INT DEFAULT NULL;
    
    -- Check if floor exists
    SELECT id INTO floor_id FROM floors WHERE name = p_floor_name;
    
    -- If not exists, create it
    IF floor_id IS NULL THEN
        INSERT INTO floors (name) VALUES (p_floor_name);
        SET floor_id = LAST_INSERT_ID();
    END IF;
    
    -- Return the floor ID
    SELECT floor_id AS id;
END$$

DROP PROCEDURE IF EXISTS `sp_ResetUserPassword`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_ResetUserPassword` (IN `p_user_id` INT, IN `p_new_password` VARCHAR(255))   BEGIN
    UPDATE users SET password = p_new_password WHERE id = p_user_id;
END$$

DROP PROCEDURE IF EXISTS `sp_UpdateLocation`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_UpdateLocation` (IN `p_id` INT, IN `p_room_number` VARCHAR(255), IN `p_type` VARCHAR(255), IN `p_latitude` DECIMAL(10,8), IN `p_longitude` DECIMAL(11,8), IN `p_floor_id` INT)   BEGIN
    UPDATE locations
    SET 
        room_number = COALESCE(p_room_number, room_number),
        type = COALESCE(p_type, type),
        latitude = COALESCE(p_latitude, latitude),
        longitude = COALESCE(p_longitude, longitude),
        floor_id = COALESCE(p_floor_id, floor_id)
    WHERE id = p_id;

    IF ROW_COUNT() > 0 THEN
        SELECT 1 AS success, 'Location updated successfully' AS message;
    ELSE
        SELECT 0 AS success, 'No changes made or location not found.' AS message;
    END IF;
END$$

DROP PROCEDURE IF EXISTS `sp_UpdateUsername`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_UpdateUsername` (IN `p_user_id` INT, IN `p_username` VARCHAR(255))   BEGIN
    UPDATE users SET username = p_username WHERE id = p_user_id;
END$$

DELIMITER ;

-- --------------------------------------------------------

--
-- Table structure for table `floors`
--

DROP TABLE IF EXISTS `floors`;
CREATE TABLE IF NOT EXISTS `floors` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=MyISAM AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `floors`
--

INSERT INTO `floors` (`id`, `name`) VALUES
(1, '3rd Floor'),
(2, '6th Floor'),
(3, '5th Floor'),
(4, '4th Floor');

-- --------------------------------------------------------

--
-- Table structure for table `locations`
--

DROP TABLE IF EXISTS `locations`;
CREATE TABLE IF NOT EXISTS `locations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `room_number` varchar(20) NOT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `type` enum('classroom','restroom','utility','cafeteria','administrator') NOT NULL,
  `floor_id` int NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`)
) ENGINE=MyISAM AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `locations`
--

INSERT INTO `locations` (`id`, `room_number`, `latitude`, `longitude`, `type`, `floor_id`) VALUES
(4, 'Cafeteria', 15.4858500, 120.9642800, 'cafeteria', 1),
(5, 'Elevator', 15.4857500, 120.9642800, 'utility', 1),
(6, 'Bathroom (Left)', 15.4856500, 120.9642800, 'restroom', 1),
(7, 'D302', 15.4855000, 120.9642800, 'classroom', 1),
(8, 'D303', 15.4855000, 120.9643800, 'classroom', 1),
(9, 'Amphitheater', 15.4856500, 120.9647000, 'utility', 1),
(10, 'D327', 15.4858500, 120.9650500, 'classroom', 1),
(11, 'D326', 15.4857500, 120.9650500, 'classroom', 1),
(12, 'D325', 15.4856500, 120.9650500, 'classroom', 1),
(13, 'D324', 15.4855500, 120.9650500, 'classroom', 1),
(14, 'D321', 15.4858500, 120.9651500, 'classroom', 1),
(15, 'Stairs', 15.4857500, 120.9651500, 'utility', 1),
(16, 'Bathroom (Right)', 15.4856500, 120.9651500, 'restroom', 1),
(17, 'D322', 15.4855500, 120.9651500, 'classroom', 1),
(18, 'D323', 15.4854500, 120.9651500, 'classroom', 1);

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
CREATE TABLE IF NOT EXISTS `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('admin','user') NOT NULL DEFAULT 'user',
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=MyISAM AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `username`, `password`, `role`) VALUES
(1, 'adminlopez', '$2b$10$P0eWy9SbefC2bQn7abuMeeYZt.ufZQMAsztnzFMKvl1/L1TOHRqnW', 'admin'),
(2, 'admingopez', '$2b$10$EEnusIEUMpzSBXwlQr59/..SYpaVtTSrtkHgHHJc80l5mCpD48pDm', 'admin'),
(3, 'admindelizo', '123', 'admin'),
(4, 'adminmartin', '123', 'admin'),
(5, 'adminrillera', '123', 'admin'),
(6, 'adminbatac', '123', 'admin'),
(7, 'adminarciaga', '123', 'admin');
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
