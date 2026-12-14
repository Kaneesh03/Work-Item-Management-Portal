SET XACT_ABORT ON;
BEGIN TRANSACTION;
INSERT dbo.Categories(Name) VALUES ('Design'),('Engineering'),('Marketing');
INSERT dbo.Statuses(Name,IsClosed) VALUES ('To do',0),('In progress',0),('Done',1);
INSERT dbo.Tasks(CategoryId,StatusId,Priority,DueDate,Title)
SELECT c.Id,s.Id,x.p,DATEADD(day,x.d,GETDATE()),x.title
FROM (VALUES
 ('Design','In progress',3,0,'Review homepage wireframes'),
 ('Engineering','To do',2,1,'Set up staging environment'),
 ('Marketing','In progress',3,2,'Draft launch announcement'),
 ('Design','To do',1,3,'Update brand guidelines'),
 ('Engineering','Done',2,-1,'Test checkout flow'),
 ('Marketing','To do',2,5,'Plan customer interviews'),
 ('Engineering','Done',1,-2,'Document API changes')
) x(category,status,p,d,title)
JOIN dbo.Categories c ON c.Name=x.category
JOIN dbo.Statuses s ON s.Name=x.status;
COMMIT;
