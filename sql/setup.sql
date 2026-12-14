-- Run once in an empty database using SSMS or sqlcmd -b
SET XACT_ABORT ON;
BEGIN TRANSACTION;
CREATE TABLE dbo.Categories (
 Id int IDENTITY PRIMARY KEY,
 Name nvarchar(60) NOT NULL UNIQUE CHECK (LEN(TRIM(Name)) > 0)
);
CREATE TABLE dbo.Statuses (
 Id int IDENTITY PRIMARY KEY,
 Name nvarchar(60) NOT NULL UNIQUE CHECK (LEN(TRIM(Name)) > 0),
 IsClosed bit NOT NULL DEFAULT 0
);
CREATE TABLE dbo.Tasks (
 Id int IDENTITY PRIMARY KEY,
 Title nvarchar(150) NOT NULL CHECK (LEN(TRIM(Title)) > 0),
 Notes nvarchar(2000) NOT NULL DEFAULT '',
 CategoryId int NOT NULL REFERENCES dbo.Categories(Id),
 StatusId int NOT NULL REFERENCES dbo.Statuses(Id),
 DueDate date NULL,
 Priority int NOT NULL CHECK (Priority BETWEEN 1 AND 3)
);
CREATE INDEX IX_Tasks_StatusDue ON dbo.Tasks(StatusId, DueDate);
CREATE INDEX IX_Tasks_Category ON dbo.Tasks(CategoryId);
GO
CREATE VIEW dbo.TaskDetails AS
 SELECT t.*, c.Name AS Category, s.Name AS Status, s.IsClosed
 FROM dbo.Tasks t JOIN dbo.Categories c ON t.CategoryId=c.Id
 JOIN dbo.Statuses s ON t.StatusId=s.Id;
GO
CREATE PROCEDURE dbo.OpenWork @Through date AS
 SELECT * FROM dbo.TaskDetails WHERE IsClosed=0 AND DueDate<=@Through
 ORDER BY DueDate, Priority DESC, Id;
GO
COMMIT;
GO
