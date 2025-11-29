<?php
class database {
    private $host = 'localhost';
    private $port = '3306';
    private $dbname = 'floodctrl-mid';
    private $username = 'root';
    private $password = '';

    public $pdo;

    public function __construct() {
        try {
            $this->pdo = new PDO(
                "mysql:host={$this->host};port={$this->port};dbname={$this->dbname};charset=utf8",
                $this->username,
                $this->password
            );
            $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        } catch (PDOException $e) {
            die(json_encode([
                'success' => false,
                'error' => 'Database Connection Failed: ' . $e->getMessage()
            ]));
        }
    }
}
?>