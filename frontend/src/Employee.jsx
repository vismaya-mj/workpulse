
import { useEffect, useState } from "react";

function Employee() {
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch("http://localhost:8080/api/employees")
            .then((response) => {
                if (!response.ok) {
                    throw new Error("Failed to fetch employees");
                }
                return response.json();
            })
            .then((data) => {
                setEmployees(data);
                setLoading(false);
            })
            .catch((error) => {
                console.error("Employee error:", error);
                setLoading(false);
            });
    }, []);

    return (
        <div>
            <h1>Employee Management</h1>
            <p>Manage all your employees here.</p>

            {loading ? (
                <p>Loading employees...</p>
            ) : (
                <table style={{
                    width: "100%",
                    background: "white",
                    borderCollapse: "collapse",
                    marginTop: "25px"
                }}>
                    <thead>
                    <tr style={{ background: "#e5e7eb" }}>
                        <th style={cellStyle}>Employee Code</th>
                        <th style={cellStyle}>First Name</th>
                        <th style={cellStyle}>Last Name</th>
                        <th style={cellStyle}>Email</th>
                        <th style={cellStyle}>Designation</th>
                    </tr>
                    </thead>

                    <tbody>
                    {employees.map((employee) => (
                        <tr key={employee.id}>
                            <td style={cellStyle}>{employee.employeeCode}</td>
                            <td style={cellStyle}>{employee.firstName}</td>
                            <td style={cellStyle}>{employee.lastName}</td>
                            <td style={cellStyle}>{employee.email}</td>
                            <td style={cellStyle}>{employee.designation}</td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            )}

            {!loading && employees.length === 0 && (
                <p>No employees found.</p>
            )}
        </div>
    );
}

const cellStyle = {
    padding: "15px",
    border: "1px solid #e5e7eb",
    textAlign: "left"
};

export default Employee;
